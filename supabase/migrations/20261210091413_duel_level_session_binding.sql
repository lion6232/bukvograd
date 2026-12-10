
drop function if exists public.start_duel_verified_level(uuid,bigint,text,text[]);
create function public.start_duel_verified_level(
  p_duel_id uuid,p_telegram_user_id bigint,p_mode text,p_level_index integer,p_lang text,p_expected_words text[]
) returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_duel public.duel_invitations%rowtype; v_session_id uuid; v_existing boolean; v_next integer; v_recent integer;
begin
  if p_duel_id is null or p_telegram_user_id is null or p_mode not in ('normal','expert')
    or p_level_index is null or p_level_index<0 or p_level_index>999
    or p_lang not in ('ru','uk','en') or p_expected_words is null
    or cardinality(p_expected_words) not between 2 and 5
    or exists(select 1 from unnest(p_expected_words) w where w !~ '^[A-ZА-ЯІЇЄҐ]+$' or length(w)<3 or length(w)>9) then
    raise exception 'Invalid duel level request';
  end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found or v_duel.status<>'accepted' or v_duel.lang<>p_lang or v_duel.mode<>p_mode or v_duel.level_index<>p_level_index then
    raise exception 'Duel is not active or level does not match';
  end if;
  if p_telegram_user_id=v_duel.inviter_telegram_id then v_session_id:=v_duel.inviter_level_session_id;
  elsif p_telegram_user_id=v_duel.invitee_telegram_id then v_session_id:=v_duel.invitee_level_session_id;
  else raise exception 'Player is not a participant'; end if;
  if v_session_id is not null then return v_session_id; end if;
  insert into public.player_verified_progress(telegram_user_id) values(p_telegram_user_id) on conflict(telegram_user_id) do nothing;
  select case when p_mode='normal' then normal_level else expert_level end into v_next
  from public.player_verified_progress where telegram_user_id=p_telegram_user_id for update;
  select exists(select 1 from public.player_level_sessions where telegram_user_id=p_telegram_user_id and mode=p_mode) into v_existing;
  if v_existing and p_level_index<>v_next then raise exception 'Verified levels must be completed in order'; end if;
  if not v_existing then update public.player_verified_progress set
    normal_level=case when p_mode='normal' then p_level_index else normal_level end,
    expert_level=case when p_mode='expert' then p_level_index else expert_level end,
    updated_at=clock_timestamp() where telegram_user_id=p_telegram_user_id; end if;
  select count(*) into v_recent from public.player_level_sessions where telegram_user_id=p_telegram_user_id and started_at>clock_timestamp()-interval '1 minute';
  if v_recent>=10 then raise exception 'Too many level starts'; end if;
  insert into public.player_level_sessions(telegram_user_id,mode,level_index,expected_words,duel_id)
  values(p_telegram_user_id,p_mode,p_level_index,p_expected_words,p_duel_id) returning session_id into v_session_id;
  update public.duel_invitations set
    inviter_level_session_id=case when p_telegram_user_id=v_duel.inviter_telegram_id then v_session_id else inviter_level_session_id end,
    invitee_level_session_id=case when p_telegram_user_id=v_duel.invitee_telegram_id then v_session_id else invitee_level_session_id end,
    match_started_at=coalesce(match_started_at,clock_timestamp()),updated_at=clock_timestamp() where id=p_duel_id;
  return v_session_id;
end;
$$;
revoke all on function public.start_duel_verified_level(uuid,bigint,text,integer,text,text[]) from public,anon,authenticated;
grant execute on function public.start_duel_verified_level(uuid,bigint,text,integer,text,text[]) to service_role;
