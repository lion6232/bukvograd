CREATE OR REPLACE FUNCTION public.complete_verified_level(
  p_telegram_user_id bigint, p_session_id uuid, p_words text[], p_used integer
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_session public.player_level_sessions%rowtype;
  v_progress public.player_verified_progress%rowtype;
  v_state jsonb;
  v_elapsed integer;
  v_stars smallint;
  v_reward integer;
  v_coins bigint;
BEGIN
  IF p_used IS NULL OR p_used < 0 OR p_used > 100 THEN
    RAISE EXCEPTION 'invalid hint count' USING errcode = '22023';
  END IF;
  SELECT * INTO v_session FROM public.player_level_sessions
  WHERE session_id = p_session_id AND telegram_user_id = p_telegram_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid session' USING errcode = '23505'; END IF;
  IF v_session.completed_at IS NOT NULL THEN
    SELECT * INTO v_progress FROM public.player_verified_progress
    WHERE telegram_user_id = p_telegram_user_id;
    SELECT state INTO v_state FROM public.player_progress
    WHERE telegram_user_id = p_telegram_user_id;
    v_state := coalesce(v_state, '{}'::jsonb);
    v_coins := CASE WHEN coalesce(v_state->>'coins', '') ~ '^[0-9]{1,18}$'
      THEN (v_state->>'coins')::bigint ELSE 0 END;
    RETURN jsonb_build_object('ok', true, 'already_completed', true,
      'stars', v_session.claimed_stars, 'reward', v_session.claimed_reward,
      'normal_level', v_progress.normal_level, 'expert_level', v_progress.expert_level,
      'verified_coins', v_progress.verified_coins, 'coins', v_coins,
      'completed_levels', v_progress.completed_levels);
  END IF;
  IF p_words IS NULL OR cardinality(p_words) <> cardinality(v_session.expected_words)
     OR ARRAY(SELECT w FROM unnest(p_words) AS x(w) ORDER BY w COLLATE "C")
        IS DISTINCT FROM
        ARRAY(SELECT w FROM unnest(v_session.expected_words) AS x(w) ORDER BY w COLLATE "C") THEN
    RAISE EXCEPTION 'level words mismatch' USING errcode = '22023';
  END IF;
  v_elapsed := extract(epoch FROM (clock_timestamp() - v_session.started_at))::integer;
  -- The server session is created asynchronously while the board is already playable.
  -- A short solve can therefore finish before the old per-word minimum elapsed time.
  -- Keep a one-second floor while retaining ownership, exact-word, ordering and timeout checks.
  IF v_elapsed < 1 OR v_elapsed > 1800 THEN
    RAISE EXCEPTION 'invalid completion time' USING errcode = '22023';
  END IF;
  -- Expert play timer pauses in the client; server wall time must allow those pauses.
  -- The client still enforces 180 seconds of active play; this is only a 30-minute safety ceiling.
  IF v_session.mode = 'expert' AND v_elapsed > 1800 THEN
    RAISE EXCEPTION 'expert level time expired' USING errcode = '22023';
  END IF;
  v_stars := CASE WHEN v_elapsed <= 90 THEN 3 WHEN v_elapsed <= 150 THEN 2 ELSE 1 END;
  v_reward := CASE WHEN v_session.mode = 'expert' THEN 90 ELSE 30 END;
  SELECT * INTO v_progress FROM public.player_verified_progress
  WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  IF (v_session.mode = 'normal' AND v_session.level_index <> v_progress.normal_level)
     OR (v_session.mode = 'expert' AND v_session.level_index <> v_progress.expert_level) THEN
    RAISE EXCEPTION 'level already credited or out of order' USING errcode = '23505';
  END IF;
  UPDATE public.player_level_sessions
  SET completed_at = clock_timestamp(), claimed_stars = v_stars, claimed_reward = v_reward
  WHERE session_id = p_session_id;
  UPDATE public.player_verified_progress
  SET normal_level = CASE WHEN v_session.mode = 'normal' THEN v_session.level_index + 1 ELSE normal_level END,
      expert_level = CASE WHEN v_session.mode = 'expert' THEN v_session.level_index + 1 ELSE expert_level END,
      normal_stars = CASE WHEN v_session.mode = 'normal'
        THEN jsonb_set(normal_stars, ARRAY[v_session.level_index::text],
          to_jsonb(greatest(coalesce((normal_stars->>v_session.level_index::text)::int, 0), v_stars)), true)
        ELSE normal_stars END,
      expert_stars = CASE WHEN v_session.mode = 'expert'
        THEN jsonb_set(expert_stars, ARRAY[v_session.level_index::text],
          to_jsonb(greatest(coalesce((expert_stars->>v_session.level_index::text)::int, 0), v_stars)), true)
        ELSE expert_stars END,
      verified_coins = verified_coins + v_reward,
      completed_levels = completed_levels + 1,
      updated_at = clock_timestamp()
  WHERE telegram_user_id = p_telegram_user_id RETURNING * INTO v_progress;
  INSERT INTO public.player_progress(telegram_user_id, state, schema_version)
  VALUES (p_telegram_user_id, jsonb_build_object('coins', 0, 'inv', jsonb_build_object('l', 0)), 1)
  ON CONFLICT (telegram_user_id) DO NOTHING;
  SELECT state INTO v_state FROM public.player_progress
  WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  v_state := coalesce(v_state, '{}'::jsonb);
  v_coins := CASE WHEN coalesce(v_state->>'coins', '') ~ '^[0-9]{1,18}$'
    THEN (v_state->>'coins')::bigint ELSE 0 END;
  v_coins := v_coins + v_reward;
  v_state := jsonb_set(v_state, '{coins}', to_jsonb(v_coins), true);
  UPDATE public.player_progress SET state = v_state, updated_at = clock_timestamp()
  WHERE telegram_user_id = p_telegram_user_id;
  RETURN jsonb_build_object('ok', true, 'already_completed', false,
    'stars', v_stars, 'reward', v_reward,
    'normal_level', v_progress.normal_level, 'expert_level', v_progress.expert_level,
    'verified_coins', v_progress.verified_coins, 'coins', v_coins,
    'completed_levels', v_progress.completed_levels);
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_verified_level(bigint, uuid, text[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_verified_level(bigint, uuid, text[], integer) TO service_role;