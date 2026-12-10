
alter table public.duel_invitations drop constraint if exists duel_invitations_status_check;
alter table public.duel_invitations add constraint duel_invitations_status_check
  check (status = any (array['pending','accepted','completed','declined','expired','cancelled']));
update public.duel_invitations
set match_deadline_at=coalesce(accepted_at,updated_at,created_at)+interval '35 minutes'
where status='accepted' and match_deadline_at is null;
create index if not exists duel_invitations_match_deadline_idx
  on public.duel_invitations(status,match_deadline_at)
  where status='accepted' and match_deadline_at is not null;

create or replace function public.accept_duel_invitation(p_duel_id uuid,p_telegram_user_id bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_duel public.duel_invitations%rowtype; v_state jsonb; v_balance bigint; v_now_ms bigint;
begin
  if p_duel_id is null or p_telegram_user_id is null then raise exception 'Invalid duel acceptance'; end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found then raise exception 'Duel invitation not found'; end if;
  if v_duel.status='accepted' and v_duel.invitee_telegram_id=p_telegram_user_id then
    select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id;
    v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
    return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance,'already_accepted',true);
  end if;
  if v_duel.status<>'pending' or v_duel.expires_at is null or v_duel.expires_at<=clock_timestamp() then raise exception 'Duel invitation is no longer available'; end if;
  if v_duel.inviter_telegram_id=p_telegram_user_id then raise exception 'You cannot accept your own invitation'; end if;
  if v_duel.invitee_telegram_id is not null then raise exception 'Duel invitation has already been accepted'; end if;
  perform p.telegram_user_id from public.player_progress p where p.telegram_user_id in (v_duel.inviter_telegram_id,p_telegram_user_id) order by p.telegram_user_id for update;
  select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id for update;
  if not found then raise exception 'Player progress not found'; end if;
  v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
  if v_balance<v_duel.stake then raise exception 'Not enough coins'; end if;
  v_now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
  update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance-v_duel.stake),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=p_telegram_user_id;
  update public.duel_invitations set invitee_telegram_id=p_telegram_user_id,status='accepted',accepted_at=clock_timestamp(),match_started_at=clock_timestamp(),match_deadline_at=clock_timestamp()+interval '35 minutes',updated_at=clock_timestamp() where id=p_duel_id returning * into v_duel;
  return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance-v_duel.stake,'already_accepted',false);
end;
$$;
revoke all on function public.accept_duel_invitation(uuid,bigint) from public,anon,authenticated;
grant execute on function public.accept_duel_invitation(uuid,bigint) to service_role;

create or replace function public.cancel_duel_invitation(p_duel_id uuid,p_telegram_user_id bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_duel public.duel_invitations%rowtype; v_state jsonb; v_balance bigint; v_now_ms bigint;
begin
  if p_duel_id is null or p_telegram_user_id is null then raise exception 'Invalid cancellation'; end if;
  select * into v_duel from public.duel_invitations where id=p_duel_id for update;
  if not found then raise exception 'Duel invitation not found'; end if;
  if v_duel.inviter_telegram_id<>p_telegram_user_id then raise exception 'Only the creator can cancel this invitation'; end if;
  if v_duel.status='cancelled' then
    select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id;
    v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
    return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance,'already_cancelled',true);
  end if;
  if v_duel.status<>'pending' then raise exception 'Only pending invitations can be cancelled'; end if;
  select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id for update;
  if not found then raise exception 'Player progress not found'; end if;
  v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
  if v_duel.stake>0 and v_duel.stake_refunded_at is null then
    v_now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
    v_balance:=v_balance+v_duel.stake;
    update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=p_telegram_user_id;
  end if;
  update public.duel_invitations set status='cancelled',stake_refunded_at=case when stake>0 then coalesce(stake_refunded_at,clock_timestamp()) else stake_refunded_at end,updated_at=clock_timestamp() where id=p_duel_id returning * into v_duel;
  return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance,'already_cancelled',false);
end;
$$;
revoke all on function public.cancel_duel_invitation(uuid,bigint) from public,anon,authenticated;
grant execute on function public.cancel_duel_invitation(uuid,bigint) to service_role;

create or replace function public.expire_duel_matches()
returns integer language plpgsql security definer set search_path=''
as $$
declare
  v_duel public.duel_invitations%rowtype; v_session public.player_level_sessions%rowtype;
  v_inviter_state jsonb; v_invitee_state jsonb; v_inviter_balance bigint; v_invitee_balance bigint;
  v_elapsed_ms integer; v_score integer; v_words integer; v_winner bigint; v_now_ms bigint; v_count integer:=0;
begin
  for v_duel in select * from public.duel_invitations
    where status='accepted' and match_deadline_at is not null and match_deadline_at<=clock_timestamp()
    order by match_deadline_at for update skip locked
  loop
    if v_duel.inviter_submitted_at is null and v_duel.inviter_level_session_id is not null then
      select * into v_session from public.player_level_sessions where session_id=v_duel.inviter_level_session_id and duel_id=v_duel.id and telegram_user_id=v_duel.inviter_telegram_id and completed_at is not null;
      if found then
        v_elapsed_ms:=greatest(1,floor(extract(epoch from (v_session.completed_at-v_session.started_at))*1000)::integer);
        if v_elapsed_ms<=1800000 then
          v_words:=cardinality(v_session.expected_words);v_score:=v_words*1000+coalesce(v_session.claimed_stars,0)*100+greatest(0,1800000-v_elapsed_ms)/1000;
          update public.duel_invitations set inviter_submitted_at=v_session.completed_at,inviter_score=v_score,inviter_words=v_words,inviter_time_ms=v_elapsed_ms where id=v_duel.id;
        end if;
      end if;
    end if;
    if v_duel.invitee_submitted_at is null and v_duel.invitee_level_session_id is not null then
      select * into v_session from public.player_level_sessions where session_id=v_duel.invitee_level_session_id and duel_id=v_duel.id and telegram_user_id=v_duel.invitee_telegram_id and completed_at is not null;
      if found then
        v_elapsed_ms:=greatest(1,floor(extract(epoch from (v_session.completed_at-v_session.started_at))*1000)::integer);
        if v_elapsed_ms<=1800000 then
          v_words:=cardinality(v_session.expected_words);v_score:=v_words*1000+coalesce(v_session.claimed_stars,0)*100+greatest(0,1800000-v_elapsed_ms)/1000;
          update public.duel_invitations set invitee_submitted_at=v_session.completed_at,invitee_score=v_score,invitee_words=v_words,invitee_time_ms=v_elapsed_ms where id=v_duel.id;
        end if;
      end if;
    end if;
    select * into v_duel from public.duel_invitations where id=v_duel.id;
    if v_duel.inviter_submitted_at is not null and v_duel.invitee_submitted_at is not null then
      if v_duel.inviter_score>v_duel.invitee_score or (v_duel.inviter_score=v_duel.invitee_score and v_duel.inviter_time_ms<v_duel.invitee_time_ms) then v_winner:=v_duel.inviter_telegram_id;
      elsif v_duel.invitee_score>v_duel.inviter_score or (v_duel.invitee_score=v_duel.invitee_score and v_duel.invitee_time_ms<v_duel.inviter_time_ms) then v_winner:=v_duel.invitee_telegram_id;
      else v_winner:=null; end if;
    elsif v_duel.inviter_submitted_at is not null then v_winner:=v_duel.inviter_telegram_id;
    elsif v_duel.invitee_submitted_at is not null then v_winner:=v_duel.invitee_telegram_id;
    else v_winner:=null; end if;
    perform p.telegram_user_id from public.player_progress p where p.telegram_user_id in (v_duel.inviter_telegram_id,v_duel.invitee_telegram_id) order by p.telegram_user_id for update;
    select state into v_inviter_state from public.player_progress where telegram_user_id=v_duel.inviter_telegram_id;
    select state into v_invitee_state from public.player_progress where telegram_user_id=v_duel.invitee_telegram_id;
    v_inviter_balance:=greatest(0,coalesce((v_inviter_state->>'coins')::bigint,0));v_invitee_balance:=greatest(0,coalesce((v_invitee_state->>'coins')::bigint,0));
    v_now_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
    if v_duel.stake>0 then
      if v_winner is null then v_inviter_balance:=v_inviter_balance+v_duel.stake;v_invitee_balance:=v_invitee_balance+v_duel.stake;
      elsif v_winner=v_duel.inviter_telegram_id then v_inviter_balance:=v_inviter_balance+(v_duel.stake*2);
      else v_invitee_balance:=v_invitee_balance+(v_duel.stake*2); end if;
      update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_inviter_balance),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=v_duel.inviter_telegram_id;
      update public.player_progress set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_invitee_balance),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),updated_at=clock_timestamp() where telegram_user_id=v_duel.invitee_telegram_id;
    end if;
    update public.duel_invitations set status='completed',winner_telegram_id=v_winner,settled_at=clock_timestamp(),updated_at=clock_timestamp() where id=v_duel.id;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.expire_duel_matches() from public,anon,authenticated;
grant execute on function public.expire_duel_matches() to service_role;

do $$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname='expire-duel-matches';
    perform cron.schedule('expire-duel-matches','* * * * *','select public.expire_duel_matches();');
  end if;
end
$$;
