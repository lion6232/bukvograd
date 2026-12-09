CREATE OR REPLACE FUNCTION public.expire_duel_invitations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_duel public.duel_invitations%rowtype;
  v_state jsonb;
  v_balance bigint;
  v_count integer := 0;
  v_now_ms bigint;
BEGIN
  FOR v_duel IN
    UPDATE public.duel_invitations
    SET status = 'expired',
        expires_at = coalesce(expires_at, created_at + interval '5 minutes'),
        updated_at = clock_timestamp()
    WHERE status = 'pending'
      AND coalesce(expires_at, created_at + interval '5 minutes') <= clock_timestamp()
    RETURNING *
  LOOP
    IF v_duel.stake > 0 AND v_duel.stake_refunded_at IS NULL THEN
      SELECT state INTO v_state
      FROM public.player_progress
      WHERE telegram_user_id = v_duel.inviter_telegram_id
      FOR UPDATE;

      IF FOUND THEN
        v_balance := greatest(0, coalesce((v_state->>'coins')::bigint, 0));
        v_now_ms := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
        UPDATE public.player_progress
        SET state = jsonb_set(
          jsonb_set(coalesce(state, '{}'::jsonb), '{coins}', to_jsonb(v_balance + v_duel.stake), true),
          '{_localUpdatedAt}', to_jsonb(v_now_ms), true
        ),
        updated_at = clock_timestamp()
        WHERE telegram_user_id = v_duel.inviter_telegram_id;

        UPDATE public.duel_invitations
        SET stake_refunded_at = clock_timestamp()
        WHERE id = v_duel.id AND stake_refunded_at IS NULL;
      END IF;
    END IF;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$function$;
