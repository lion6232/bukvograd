alter table public.duel_invitations
  add column if not exists match_started_at timestamptz,
  add column if not exists match_deadline_at timestamptz,
  add column if not exists inviter_submitted_at timestamptz,
  add column if not exists invitee_submitted_at timestamptz,
  add column if not exists inviter_score integer,
  add column if not exists invitee_score integer,
  add column if not exists inviter_words integer,
  add column if not exists invitee_words integer,
  add column if not exists inviter_time_ms integer,
  add column if not exists invitee_time_ms integer,
  add column if not exists winner_telegram_id bigint,
  add column if not exists settled_at timestamptz;

create or replace function public.accept_duel_invitation(
  p_duel_id uuid,
  p_telegram_user_id bigint
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_duel public.duel_invitations%rowtype;
  v_state jsonb;
  v_balance bigint;
  v_now_ms bigint;
begin
  if p_duel_id is null or p_telegram_user_id is null then
    raise exception 'Invalid duel acceptance';
  end if;

  select * into v_duel
  from public.duel_invitations
  where id = p_duel_id
  for update;

  if not found then
    raise exception 'Duel invitation not found';
  end if;

  -- A retry by the same invitee is idempotent and never charges twice.
  if v_duel.status = 'accepted'
     and v_duel.invitee_telegram_id = p_telegram_user_id then
    select state into v_state
    from public.player_progress
    where telegram_user_id = p_telegram_user_id;
    v_balance := greatest(0, coalesce((v_state->>'coins')::bigint, 0));
    return jsonb_build_object(
      'duel', to_jsonb(v_duel),
      'wallet_coins', v_balance,
      'already_accepted', true
    );
  end if;

  if v_duel.status <> 'pending'
     or v_duel.expires_at is null
     or v_duel.expires_at <= clock_timestamp() then
    raise exception 'Duel invitation is no longer available';
  end if;

  if v_duel.inviter_telegram_id = p_telegram_user_id then
    raise exception 'You cannot accept your own invitation';
  end if;

  if v_duel.invitee_telegram_id is not null then
    raise exception 'Duel invitation has already been accepted';
  end if;

  -- Lock both wallets in stable ID order to prevent double spending and deadlocks.
  perform p.telegram_user_id
  from public.player_progress p
  where p.telegram_user_id in (v_duel.inviter_telegram_id, p_telegram_user_id)
  order by p.telegram_user_id
  for update;

  select state into v_state
  from public.player_progress
  where telegram_user_id = p_telegram_user_id
  for update;

  if not found then
    raise exception 'Player progress not found';
  end if;

  v_balance := greatest(0, coalesce((v_state->>'coins')::bigint, 0));
  if v_balance < v_duel.stake then
    raise exception 'Not enough coins';
  end if;

  v_now_ms := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;

  update public.player_progress
  set state = jsonb_set(
        jsonb_set(coalesce(state, '{}'::jsonb), '{coins}', to_jsonb(v_balance - v_duel.stake), true),
        '{_localUpdatedAt}', to_jsonb(v_now_ms), true
      ),
      updated_at = clock_timestamp()
  where telegram_user_id = p_telegram_user_id;

  update public.duel_invitations
  set invitee_telegram_id = p_telegram_user_id,
      status = 'accepted',
      accepted_at = clock_timestamp(),
      match_started_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = p_duel_id
  returning * into v_duel;

  return jsonb_build_object(
    'duel', to_jsonb(v_duel),
    'wallet_coins', v_balance - v_duel.stake,
    'already_accepted', false
  );
end;
$$;

revoke all on function public.accept_duel_invitation(uuid, bigint) from public, anon, authenticated;
grant execute on function public.accept_duel_invitation(uuid, bigint) to service_role;
