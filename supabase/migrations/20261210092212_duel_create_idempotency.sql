
alter table public.duel_invitations add column if not exists request_id uuid;
create unique index if not exists duel_invitations_creator_request_uidx
  on public.duel_invitations(inviter_telegram_id,request_id)
  where request_id is not null;

create or replace function public.create_duel_invitation(
  p_telegram_user_id bigint,p_first_name text,p_username text,
  p_stake integer,p_level_index integer,p_mode text,p_lang text,p_request_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_state jsonb;v_balance bigint;v_duel public.duel_invitations%rowtype;
  v_now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
  if p_telegram_user_id is null or p_telegram_user_id<=0 or p_request_id is null
    or p_stake not in (0,10,50) or p_level_index is null or p_level_index<0 or p_level_index>999
    or p_mode not in ('normal','expert') or p_lang not in ('ru','uk','en') then raise exception 'Invalid duel settings'; end if;
  select state into v_state from public.player_progress where telegram_user_id=p_telegram_user_id for update;
  if not found then raise exception 'Player progress not found'; end if;
  v_balance:=greatest(0,coalesce((v_state->>'coins')::bigint,0));
  select * into v_duel from public.duel_invitations where inviter_telegram_id=p_telegram_user_id and request_id=p_request_id;
  if found then
    if v_duel.stake<>p_stake or v_duel.level_index<>p_level_index or v_duel.mode<>p_mode or v_duel.lang<>p_lang then
      raise exception 'Request ID was already used with different duel settings';
    end if;
    return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance,'already_created',true);
  end if;
  if v_balance<p_stake then raise exception 'Not enough coins'; end if;
  update public.player_progress set
    state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{coins}',to_jsonb(v_balance-p_stake),true),'{_localUpdatedAt}',to_jsonb(v_now_ms),true),
    updated_at=clock_timestamp() where telegram_user_id=p_telegram_user_id;
  insert into public.duel_invitations(inviter_telegram_id,inviter_first_name,inviter_username,stake,level_index,mode,lang,request_id,expires_at)
  values(p_telegram_user_id,left(coalesce(p_first_name,'Игрок'),64),nullif(left(coalesce(p_username,''),64),''),p_stake,p_level_index,p_mode,p_lang,p_request_id,clock_timestamp()+interval '5 minutes')
  returning * into v_duel;
  return jsonb_build_object('duel',to_jsonb(v_duel),'wallet_coins',v_balance-p_stake,'already_created',false);
end;
$$;
revoke all on function public.create_duel_invitation(bigint,text,text,integer,integer,text,text,uuid) from public,anon,authenticated;
grant execute on function public.create_duel_invitation(bigint,text,text,integer,integer,text,text,uuid) to service_role;
