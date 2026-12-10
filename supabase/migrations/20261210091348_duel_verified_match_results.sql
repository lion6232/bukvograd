
alter table public.duel_invitations
  add column if not exists lang text not null default 'ru',
  add column if not exists inviter_level_session_id uuid,
  add column if not exists invitee_level_session_id uuid;
alter table public.player_level_sessions add column if not exists duel_id uuid;
create index if not exists player_level_sessions_duel_id_idx on public.player_level_sessions (duel_id) where duel_id is not null;

create or replace function public.create_duel_invitation(
  p_telegram_user_id bigint,p_first_name text,p_username text,
  p_stake integer,p_level_index integer,p_mode text,p_lang text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_state jsonb; v_balance bigint; v_duel public.duel_invitations%rowtype;
  v_now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if p_telegram_user_id is null or p_telegram_user_id<=0 or p_stake not in (0,10,50)
    or p_level_index is null or p_level_index<0 or p_level_index>999
    or p_mode not in ('normal','expert') or p_lang not in ('ru','uk','en') then
    raise exception 'Invalid duel settings';
  end if;
  select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id for update;
  if not found then raise exception 'Player progress not found'; end if;
  v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
  if v_balance<p_stake then raise exception 'Not enough coins'; end if;
  update public.player_progress
  set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance-p_stake),true),
    '{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp()
  where telegram_user_id=p_telegram_user_id;
  insert into public.duel_invitations(inviter_telegram_id,inviter_first_name,inviter_username,stake,level_index,mode,lang,expires_at)
  values(p_telegram_user_id,left(coalesce(p_first_name,'Игрок'),64),nullif(left(coalesce(p_username,''),64),''),
    p_stake,p_level_index,p_mode,p_lang,clock_timestamp()+interval '5 minutes')
  returning * into v_duel;
  return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance-p_stake);
end;
$$;
revoke all on function public.create_duel_invitation(bigint,text,text,integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.create_duel_invitation(bigint,text,text,integer,integer,text,text) to service_role;

create or replace function public.start_duel_verified_level(
  p_duel_id uuid,p_telegram_user_id bigint,p_lang text,p_expected_words text[]
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_duel public.duel_invitations%rowtype; v_session_id uuid; v_existing boolean; v_next integer; v_recent integer;
begin
  if p_duel_id is null or p_telegram_user_id is null or p_lang not in ('ru','uk','en')
    or p_expected_words is null or cardinality(p_expected_words) not between 2 and 5
    or exists(select 1 from unnest(p_expected_words) w where w !~ '^[A-ZА-ЯІЇЄҐ]+$' or length(w)<3 or length(w)>9) then
    raise exception 'Invalid duel level request';
  end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found or v_duel.status<>'accepted' or v_duel.lang<>p_lang then raise exception 'Duel is not active or language does not match'; end if;
  if p_telegram_user_id=v_duel.inviter_telegram_id then v_session_id:=v_duel.inviter_level_session_id;
  elsif p_telegram_user_id=v_duel.invitee_telegram_id then v_session_id:=v_duel.invitee_level_session_id;
  else raise exception 'Player is not a participant'; end if;
  if v_session_id is not null then return v_session_id; end if;
  insert into public.player_verified_progress(telegram_user_id) values(p_telegram_user_id) on conflict(telegram_user_id) do nothing;
  select case when v_duel.mode='normal' then normal_level else expert_level end into v_next
  from public.player_verified_progress where telegram_user_id=p_telegram_user_id for update;
  select exists(select 1 from public.player_level_sessions where telegram_user_id=p_telegram_user_id and mode=v_duel.mode) into v_existing;
  if v_existing and v_duel.level_index<>v_next then raise exception 'Verified levels must be completed in order'; end if;
  if not v_existing then
    update public.player_verified_progress set
      normal_level=case when v_duel.mode='normal' then v_duel.level_index else normal_level end,
      expert_level=case when v_duel.mode='expert' then v_duel.level_index else expert_level end,
      updated_at=clock_timestamp() where telegram_user_id=p_telegram_user_id;
  end if;
  select count(*) into v_recent from public.player_level_sessions
  where telegram_user_id=p_telegram_user_id and started_at>clock_timestamp()-interval '1 minute';
  if v_recent>=10 then raise exception 'Too many level starts'; end if;
  insert into public.player_level_sessions(telegram_user_id,mode,level_index,expected_words,duel_id)
  values(p_telegram_user_id,v_duel.mode,v_duel.level_index,p_expected_words,p_duel_id) returning session_id into v_session_id;
  update public.duel_invitations set
    inviter_level_session_id=case when p_telegram_user_id=v_duel.inviter_telegram_id then v_session_id else inviter_level_session_id end,
    invitee_level_session_id=case when p_telegram_user_id=v_duel.invitee_telegram_id then v_session_id else invitee_level_session_id end,
    match_started_at=coalesce(match_started_at,clock_timestamp()),updated_at=clock_timestamp()
  where id=p_duel_id;
  return v_session_id;
end;
$$;
revoke all on function public.start_duel_verified_level(uuid,bigint,text,text[]) from public,anon,authenticated;
grant execute on function public.start_duel_verified_level(uuid,bigint,text,text[]) to service_role;

create or replace function public.submit_duel_result(p_duel_id uuid,p_telegram_user_id bigint,p_session_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_duel public.duel_invitations%rowtype; v_session public.player_level_sessions%rowtype;
  v_elapsed_ms integer; v_word_count integer; v_score integer; v_winner bigint;
  v_inviter_state jsonb; v_invitee_state jsonb; v_inviter_balance bigint; v_invitee_balance bigint;
  v_wallet bigint; v_outcome text; v_now_ms bigint;
begin
  if p_duel_id is null or p_telegram_user_id is null or p_session_id is null then raise exception 'Invalid duel result'; end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found or p_telegram_user_id not in (v_duel.inviter_telegram_id,v_duel.invitee_telegram_id) then raise exception 'Duel not found or player is not a participant'; end if;
  if v_duel.status='completed' and v_duel.settled_at is not null then
    select state into v_inviter_state from public.player_progress where telegram_user_id=p_telegram_user_id;
    v_wallet:=greatest(0,coalesce((v_inviter_state->>'coins')::bigint,0));
    v_outcome:=case when v_duel.winner_telegram_id is null then 'draw' when v_duel.winner_telegram_id=p_telegram_user_id then 'win' else 'loss' end;
    return jsonb_build_object('duel',to_jsonb(v_duel),'settled',true,'outcome',v_outcome,'wallet_coins',v_wallet);
  end if;
  if v_duel.status<>'accepted' then raise exception 'Duel is not active'; end if;
  select * into v_session from public.player_level_sessions
  where session_id=p_session_id and telegram_user_id=p_telegram_user_id and duel_id=p_duel_id and completed_at is not null;
  if not found then raise exception 'Verified duel level is not completed'; end if;
  v_elapsed_ms:=greatest(1,floor(extract(epoch from (v_session.completed_at-v_session.started_at))*1000)::integer);
  if v_elapsed_ms>1800000 then raise exception 'Duel result time expired'; end if;
  v_word_count:=cardinality(v_session.expected_words);
  v_score:=v_word_count*1000+coalesce(v_session.claimed_stars,0)*100+greatest(0,1800000-v_elapsed_ms)/1000;
  if p_telegram_user_id=v_duel.inviter_telegram_id then
    if v_duel.inviter_submitted_at is null then
      update public.duel_invitations set inviter_submitted_at=v_session.completed_at,inviter_score=v_score,inviter_words=v_word_count,inviter_time_ms=v_elapsed_ms,updated_at=clock_timestamp() where id=p_duel_id;
    elsif v_duel.inviter_level_session_id is distinct from p_session_id then raise exception 'A different result was already submitted'; end if;
  else
    if v_duel.invitee_submitted_at is null then
      update public.duel_invitations set invitee_submitted_at=v_session.completed_at,invitee_score=v_score,invitee_words=v_word_count,invitee_time_ms=v_elapsed_ms,updated_at=clock_timestamp() where id=p_duel_id;
    elsif v_duel.invitee_level_session_id is distinct from p_session_id then raise exception 'A different result was already submitted'; end if;
  end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id;
  if v_duel.inviter_submitted_at is not null and v_duel.invitee_submitted_at is not null then
    if v_duel.inviter_score>v_duel.invitee_score or (v_duel.inviter_score=v_duel.invitee_score and v_duel.inviter_time_ms<v_duel.invitee_time_ms) then v_winner:=v_duel.inviter_telegram_id;
    elsif v_duel.invitee_score>v_duel.inviter_score or (v_duel.invitee_score=v_duel.invitee_score and v_duel.invitee_time_ms<v_duel.inviter_time_ms) then v_winner:=v_duel.invitee_telegram_id;
    else v_winner:=null; end if;
    perform p.telegram_user_id from public.player_progress p
    where p.telegram_user_id in (v_duel.inviter_telegram_id,v_duel.invitee_telegram_id)
    order by p.telegram_user_id for update;
    select state into v_inviter_state from public.player_progress where telegram_user_id=v_duel.inviter_telegram_id;
    select state into v_invitee_state from public.player_progress where telegram_user_id=v_duel.invitee_telegram_id;
    v_inviter_balance:=greatest(0,coalesce((v_inviter_state->>'coins')::bigint,0));
    v_invitee_balance:=greatest(0,coalesce((v_invitee_state->>'coins')::bigint,0));
    v_now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
    if v_duel.stake>0 then
      if v_winner is null then v_inviter_balance:=v_inviter_balance+v_duel.stake;v_invitee_balance:=v_invitee_balance+v_duel.stake;
      elsif v_winner=v_duel.inviter_telegram_id then v_inviter_balance:=v_inviter_balance+(v_duel.stake*2);
      else v_invitee_balance:=v_invitee_balance+(v_duel.stake*2); end if;
      update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_inviter_balance),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=v_duel.inviter_telegram_id;
      update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_invitee_balance),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=v_duel.invitee_telegram_id;
    end if;
    update public.duel_invitations set status='completed',winner_telegram_id=v_winner,settled_at=clock_timestamp(),updated_at=clock_timestamp() where id=p_duel_id returning * into v_duel;
  end if;
  select state into v_inviter_state from public.player_progress where telegram_user_id=p_telegram_user_id;
  v_wallet:=greatest(0,coalesce((v_inviter_state->>'coins')::bigint,0));
  v_outcome:=case when v_duel.status<>'completed' then 'pending' when v_duel.winner_telegram_id is null then 'draw' when v_duel.winner_telegram_id=p_telegram_user_id then 'win' else 'loss' end;
  return jsonb_build_object('duel',to_jsonb(v_duel),'settled',v_duel.status='completed','outcome',v_outcome,'wallet_coins',v_wallet);
end;
$$;
revoke all on function public.submit_duel_result(uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function public.submit_duel_result(uuid,bigint,uuid) to service_role;
