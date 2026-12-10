alter table public.player_level_sessions add column if not exists duel_found_words text[] not null default '{}';

create or replace function public.record_duel_word(p_telegram_user_id bigint,p_session_id uuid,p_duel_id uuid,p_word text) returns integer language plpgsql security definer set search_path='' as $$
declare v_duel public.duel_invitations%rowtype; v_session public.player_level_sessions%rowtype;
begin
 if p_telegram_user_id is null or p_session_id is null or p_duel_id is null or p_word is null or p_word !~ '^[A-ZА-ЯІЇЄҐ]{3,9}$' then raise exception 'Invalid duel word progress'; end if;
 select * into v_duel from public.duel_invitations where id=p_duel_id for update;
 if not found or v_duel.status<>'accepted' or p_telegram_user_id not in (v_duel.inviter_telegram_id,v_duel.invitee_telegram_id) then raise exception 'Duel is not active or player is not a participant'; end if;
 if (p_telegram_user_id=v_duel.inviter_telegram_id and v_duel.inviter_level_session_id is distinct from p_session_id) or (p_telegram_user_id=v_duel.invitee_telegram_id and v_duel.invitee_level_session_id is distinct from p_session_id) then raise exception 'Invalid duel session'; end if;
 select * into v_session from public.player_level_sessions where session_id=p_session_id and telegram_user_id=p_telegram_user_id and duel_id=p_duel_id for update;
 if not found or v_session.completed_at is not null then raise exception 'Duel session is not active'; end if;
 if not (p_word=any(v_session.expected_words)) then raise exception 'Word is not part of this level'; end if;
 if not (p_word=any(v_session.duel_found_words)) then update public.player_level_sessions set duel_found_words=array_append(duel_found_words,p_word) where session_id=p_session_id returning * into v_session; end if;
 return cardinality(v_session.duel_found_words);
end;
$$;
revoke all on function public.record_duel_word(bigint,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.record_duel_word(bigint,uuid,uuid,text) to service_role;
