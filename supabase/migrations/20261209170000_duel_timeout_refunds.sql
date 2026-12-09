create extension if not exists pg_cron with schema pg_catalog;

alter table public.duel_invitations
  add column if not exists expires_at timestamptz,
  add column if not exists stake_refunded_at timestamptz;

update public.duel_invitations
set expires_at = created_at + interval '5 minutes'
where expires_at is null;

create or replace function public.create_duel_invitation(
  p_telegram_user_id bigint,
  p_first_name text,
  p_username text,
  p_stake integer,
  p_level_index integer,
  p_mode text
) returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_state jsonb;
  v_balance bigint;
  v_duel public.duel_invitations%rowtype;
  v_now_ms bigint := floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if p_telegram_user_id is null or p_stake not in (0,10,50)
     or p_level_index is null or p_level_index < 0
     or p_mode not in ('normal','expert') then
    raise exception 'Invalid duel settings';
  end if;
  select state into v_state from public.player_progress
  where telegram_user_id=p_telegram_user_id for update;
  if not found then raise exception 'Player progress not found'; end if;
  v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
  if v_balance<p_stake then raise exception 'Not enough coins'; end if;
  update public.player_progress
  set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance-p_stake),true),
      '{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp()
  where telegram_user_id=p_telegram_user_id;
  insert into public.duel_invitations(inviter_telegram_id,inviter_first_name,inviter_username,stake,level_index,mode,expires_at)
  values(p_telegram_user_id,left(coalesce(p_first_name,'Игрок'),64),nullif(left(coalesce(p_username,''),64),''),
      p_stake,p_level_index,p_mode,clock_timestamp()+interval '5 minutes')
  returning * into v_duel;
  return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance-p_stake);
end;
$$;

create or replace function public.expire_duel_invitations()
returns integer language plpgsql security definer set search_path=''
as $$
declare
  v_duel public.duel_invitations%rowtype;
  v_state jsonb;
  v_balance bigint;
  v_count integer:=0;
  v_now_ms bigint;
begin
  for v_duel in
    update public.duel_invitations set status='expired',updated_at=clock_timestamp()
    where status='pending' and expires_at is not null and expires_at<=clock_timestamp()
    returning *
  loop
    if v_duel.stake>0 then
      select state into v_state from public.player_progress
      where telegram_user_id=v_duel.inviter_telegram_id for update;
      if found then
        v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
        v_now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
        update public.player_progress
        set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance+v_duel.stake),true),
            '{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp()
        where telegram_user_id=v_duel.inviter_telegram_id;
      end if;
      update public.duel_invitations set stake_refunded_at=clock_timestamp()
      where id=v_duel.id and stake_refunded_at is null;
    end if;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.create_duel_invitation(bigint,text,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.create_duel_invitation(bigint,text,text,integer,integer,text) to service_role;
revoke all on function public.expire_duel_invitations() from public,anon,authenticated;
grant execute on function public.expire_duel_invitations() to service_role;

do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname='expire-duel-invitations';
    perform cron.schedule('expire-duel-invitations','* * * * *','select public.expire_duel_invitations();');
  end if;
end $$;
