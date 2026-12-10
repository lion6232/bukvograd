
create table if not exists public.duel_player_stats (
  telegram_user_id bigint primary key,
  first_name text not null default 'Игрок',
  username text,
  rating integer not null default 1000 check (rating>=0),
  matches integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.duel_player_stats enable row level security;
revoke all on public.duel_player_stats from public,anon,authenticated;
grant all on public.duel_player_stats to service_role;

alter table public.duel_invitations
  add column if not exists rating_delta_inviter integer,
  add column if not exists rating_delta_invitee integer,
  add column if not exists rating_applied_at timestamptz;
create index if not exists duel_player_stats_leaderboard_idx on public.duel_player_stats(rating desc,wins desc,matches desc);

create or replace function public.upsert_duel_player_profile(p_telegram_user_id bigint,p_first_name text,p_username text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if p_telegram_user_id is null or p_telegram_user_id<=0 then raise exception 'Invalid player'; end if;
  insert into public.duel_player_stats(telegram_user_id,first_name,username)
  values(p_telegram_user_id,left(coalesce(nullif(trim(p_first_name),''),'Игрок'),64),nullif(left(coalesce(p_username,''),64),''))
  on conflict(telegram_user_id) do update set first_name=excluded.first_name,username=excluded.username,updated_at=clock_timestamp();
end;
$$;
revoke all on function public.upsert_duel_player_profile(bigint,text,text) from public,anon,authenticated;
grant execute on function public.upsert_duel_player_profile(bigint,text,text) to service_role;

create or replace function public.apply_duel_rating_after_completion()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_inviter_rating integer;v_invitee_rating integer;v_expected_inviter numeric;v_score_inviter numeric;
  v_delta_inviter integer;v_delta_invitee integer;
begin
  if new.status<>'completed' or old.status='completed' or new.rating_applied_at is not null then return new; end if;
  if new.inviter_submitted_at is null and new.invitee_submitted_at is null then return new; end if;
  insert into public.duel_player_stats(telegram_user_id,first_name)
  values(new.inviter_telegram_id,left(coalesce(new.inviter_first_name,'Игрок'),64)) on conflict(telegram_user_id) do nothing;
  insert into public.duel_player_stats(telegram_user_id,first_name)
  values(new.invitee_telegram_id,'Игрок') on conflict(telegram_user_id) do nothing;
  perform s.telegram_user_id from public.duel_player_stats s
  where s.telegram_user_id in (new.inviter_telegram_id,new.invitee_telegram_id)
  order by s.telegram_user_id for update;
  select rating into v_inviter_rating from public.duel_player_stats where telegram_user_id=new.inviter_telegram_id;
  select rating into v_invitee_rating from public.duel_player_stats where telegram_user_id=new.invitee_telegram_id;
  v_expected_inviter:=1/(1+power(10::numeric,(v_invitee_rating-v_inviter_rating)::numeric/400));
  if new.winner_telegram_id=new.inviter_telegram_id then v_score_inviter:=1;
  elsif new.winner_telegram_id=new.invitee_telegram_id then v_score_inviter:=0;
  else v_score_inviter:=0.5; end if;
  v_delta_inviter:=round(32*(v_score_inviter-v_expected_inviter))::integer;
  v_delta_invitee:=-v_delta_inviter;
  update public.duel_player_stats set
    rating=greatest(0,rating+v_delta_inviter),matches=matches+1,
    wins=wins+case when v_score_inviter=1 then 1 else 0 end,
    losses=losses+case when v_score_inviter=0 then 1 else 0 end,
    draws=draws+case when v_score_inviter=0.5 then 1 else 0 end,
    current_streak=case when v_score_inviter=1 then case when current_streak>0 then current_streak+1 else 1 end
      when v_score_inviter=0 then case when current_streak<0 then current_streak-1 else -1 end else 0 end,
    best_streak=greatest(best_streak,case when v_score_inviter=1 then case when current_streak>0 then current_streak+1 else 1 end else 0 end),
    updated_at=clock_timestamp()
  where telegram_user_id=new.inviter_telegram_id;
  update public.duel_player_stats set
    rating=greatest(0,rating+v_delta_invitee),matches=matches+1,
    wins=wins+case when v_score_inviter=0 then 1 else 0 end,
    losses=losses+case when v_score_inviter=1 then 1 else 0 end,
    draws=draws+case when v_score_inviter=0.5 then 1 else 0 end,
    current_streak=case when v_score_inviter=0 then case when current_streak>0 then current_streak+1 else 1 end
      when v_score_inviter=1 then case when current_streak<0 then current_streak-1 else -1 end else 0 end,
    best_streak=greatest(best_streak,case when v_score_inviter=0 then case when current_streak>0 then current_streak+1 else 1 end else 0 end),
    updated_at=clock_timestamp()
  where telegram_user_id=new.invitee_telegram_id;
  update public.duel_invitations set rating_delta_inviter=v_delta_inviter,rating_delta_invitee=v_delta_invitee,rating_applied_at=clock_timestamp() where id=new.id;
  return new;
end;
$$;
revoke all on function public.apply_duel_rating_after_completion() from public,anon,authenticated;
drop trigger if exists duel_rating_after_completion on public.duel_invitations;
create trigger duel_rating_after_completion after update of status on public.duel_invitations
for each row when (new.status='completed' and old.status is distinct from new.status)
execute function public.apply_duel_rating_after_completion();
