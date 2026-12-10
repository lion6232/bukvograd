
create or replace function public.start_duel_verified_level(
  p_duel_id uuid,p_telegram_user_id bigint,p_mode text,p_level_index integer,p_lang text,p_expected_words text[]
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_duel public.duel_invitations%rowtype; v_session_id uuid; v_recent integer;
begin
  if p_duel_id is null or p_telegram_user_id is null or p_mode not in ('normal','expert')
    or p_level_index is null or p_level_index<0 or p_level_index>999 or p_lang not in ('ru','uk','en')
    or p_expected_words is null or cardinality(p_expected_words) not between 2 and 5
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
  select count(*) into v_recent from public.player_level_sessions
  where telegram_user_id=p_telegram_user_id and started_at>clock_timestamp()-interval '1 minute';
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

create or replace function public.complete_duel_verified_level(
  p_telegram_user_id bigint,p_session_id uuid,p_duel_id uuid,p_words text[],p_used integer
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_session public.player_level_sessions%rowtype; v_duel public.duel_invitations%rowtype;
  v_elapsed integer; v_min_elapsed integer; v_stars smallint;
begin
  if p_telegram_user_id is null or p_session_id is null or p_duel_id is null
    or p_used is null or p_used<0 or p_used>100 or p_words is null or cardinality(p_words) not between 2 and 5 then
    raise exception 'Invalid duel completion';
  end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found or v_duel.status<>'accepted' or p_telegram_user_id not in (v_duel.inviter_telegram_id,v_duel.invitee_telegram_id) then
    raise exception 'Duel is not active or player is not a participant';
  end if;
  select * into v_session from public.player_level_sessions
  where session_id=p_session_id and telegram_user_id=p_telegram_user_id and duel_id=p_duel_id for update;
  if not found then raise exception 'Invalid duel level session'; end if;
  if v_session.completed_at is not null then
    return jsonb_build_object('ok',true,'already_completed',true,'stars',v_session.claimed_stars,'reward',0,
      'elapsed_seconds',extract(epoch from (v_session.completed_at-v_session.started_at))::integer,
      'words',cardinality(v_session.expected_words),'duel',true);
  end if;
  if p_words is distinct from v_session.expected_words then raise exception 'Duel level words mismatch'; end if;
  v_elapsed:=extract(epoch from (clock_timestamp()-v_session.started_at))::integer;
  v_min_elapsed:=greatest(10,cardinality(v_session.expected_words)*4);
  if v_elapsed<v_min_elapsed or v_elapsed>1800 then raise exception 'Invalid duel completion time'; end if;
  if v_session.mode='expert' and v_elapsed>180 then raise exception 'Expert duel time expired'; end if;
  v_stars:=case when v_session.mode='expert' then case when v_elapsed<=90 then 3 when v_elapsed<=150 then 2 else 1 end
    else least(case when v_elapsed<=90 then 3 when v_elapsed<=150 then 2 else 1 end,
      case when p_used=0 then 3 when p_used=1 then 2 else 1 end) end;
  update public.player_level_sessions set completed_at=clock_timestamp(),claimed_stars=v_stars,claimed_reward=0
  where session_id=p_session_id returning * into v_session;
  return jsonb_build_object('ok',true,'already_completed',false,'stars',v_stars,'reward',0,
    'elapsed_seconds',extract(epoch from (v_session.completed_at-v_session.started_at))::integer,
    'words',cardinality(v_session.expected_words),'duel',true);
end;
$$;
revoke all on function public.complete_duel_verified_level(bigint,uuid,uuid,text[],integer) from public,anon,authenticated;
grant execute on function public.complete_duel_verified_level(bigint,uuid,uuid,text[],integer) to service_role;
