create or replace function public.process_player_referral(p_inviter bigint, p_invitee bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_ref public.player_referrals%rowtype;
  v_inviter_exists boolean;
  v_invitee_exists boolean;
  v_completed_levels bigint;
  v_coins integer;
  v_vip_until timestamptz;
  v_vip_enabled boolean;
begin
  if p_inviter is null or p_invitee is null or p_inviter = p_invitee then
    return jsonb_build_object('status', 'rejected');
  end if;

  -- Pause referral VIP awards for Dec 18–19, 2026 (Kyiv time).
  -- Coin rewards and already-issued VIP entitlements remain unchanged.
  v_vip_enabled := (now() at time zone 'Europe/Kyiv')::date
    not between date '2026-12-18' and date '2026-12-19';

  perform pg_advisory_xact_lock(p_invitee);

  select exists(select 1 from public.player_progress where telegram_user_id = p_inviter)
  into v_inviter_exists;
  if not v_inviter_exists then
    return jsonb_build_object('status', 'invalid_inviter');
  end if;

  insert into public.player_referrals(inviter_telegram_id, invitee_telegram_id)
  values (p_inviter, p_invitee)
  on conflict (invitee_telegram_id) do nothing;

  select * into v_ref
  from public.player_referrals
  where invitee_telegram_id = p_invitee
  for update;

  if not found or v_ref.inviter_telegram_id <> p_inviter then
    return jsonb_build_object('status', 'already_attributed');
  end if;

  if v_ref.status = 'rewarded' then
    select vip_until into v_vip_until
    from public.vip_entitlements
    where telegram_user_id = p_inviter;
    return jsonb_build_object(
      'status', 'rewarded',
      'coins', coalesce(v_ref.reward_coins, 100),
      'vip_days', case when v_ref.vip_rewarded_at is null then 0 else 1 end,
      'vip_until', v_vip_until
    );
  end if;

  select exists(select 1 from public.player_progress where telegram_user_id = p_invitee)
  into v_invitee_exists;
  if not v_invitee_exists then
    return jsonb_build_object('status', 'pending', 'completed_levels', 0, 'levels_required', 5);
  end if;

  select coalesce(completed_levels, 0)
  into v_completed_levels
  from public.player_verified_progress
  where telegram_user_id = p_invitee;

  v_completed_levels := coalesce(v_completed_levels, 0);
  if v_completed_levels < 5 then
    return jsonb_build_object(
      'status', 'pending',
      'completed_levels', v_completed_levels,
      'levels_required', 5
    );
  end if;

  v_coins := greatest(0, coalesce(v_ref.reward_coins, 100));

  update public.player_referrals
  set status = 'rewarded',
      rewarded_at = now(),
      vip_rewarded_at = case when v_vip_enabled then now() else null end
  where id = v_ref.id and status = 'pending';
  if not found then
    return jsonb_build_object('status', 'already_processed');
  end if;

  update public.player_progress
  set state = jsonb_set(
      jsonb_set(
        coalesce(state, '{}'::jsonb),
        '{coins}',
        to_jsonb(greatest(0, coalesce((state->>'coins')::integer, 0)) + v_coins),
        true
      ),
      '{_localUpdatedAt}',
      to_jsonb((extract(epoch from clock_timestamp()) * 1000)::bigint),
      true
    ),
    updated_at = now()
  where telegram_user_id = p_inviter;

  if v_vip_enabled then
    insert into public.vip_entitlements(telegram_user_id, vip_until, updated_at)
    values (p_inviter, now() + interval '1 day', now())
    on conflict (telegram_user_id) do update
      set vip_until = greatest(coalesce(public.vip_entitlements.vip_until, now()), now()) + interval '1 day',
          updated_at = now()
    returning vip_until into v_vip_until;
  else
    select vip_until into v_vip_until
    from public.vip_entitlements
    where telegram_user_id = p_inviter;
  end if;

  return jsonb_build_object(
    'status', 'rewarded',
    'coins', v_coins,
    'vip_days', case when v_vip_enabled then 1 else 0 end,
    'vip_until', v_vip_until
  );
end;
$function$;

create or replace function public.process_pending_referral_after_level_progress()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_inviter bigint;
begin
  if coalesce(new.completed_levels, 0) < 5 then
    return new;
  end if;

  select inviter_telegram_id
  into v_inviter
  from public.player_referrals
  where invitee_telegram_id = new.telegram_user_id
    and status = 'pending';

  if v_inviter is not null then
    perform public.process_player_referral(v_inviter, new.telegram_user_id);
  end if;

  return new;
end;
$function$;

drop trigger if exists trg_process_pending_referral_after_level_progress
on public.player_verified_progress;

create trigger trg_process_pending_referral_after_level_progress
after insert or update of completed_levels
on public.player_verified_progress
for each row
when (new.completed_levels >= 5)
execute function public.process_pending_referral_after_level_progress();

-- Catch up referrals already pending whose invitees have reached the threshold.
do $block$
declare
  v_row record;
begin
  for v_row in
    select inviter_telegram_id, invitee_telegram_id
    from public.player_referrals
    where status = 'pending'
  loop
    perform public.process_player_referral(v_row.inviter_telegram_id, v_row.invitee_telegram_id);
  end loop;
end;
$block$;