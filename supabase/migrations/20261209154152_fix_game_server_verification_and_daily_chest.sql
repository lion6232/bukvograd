
-- Secure server-verified level rewards and AdsGram daily chest callbacks.
CREATE OR REPLACE FUNCTION public.record_daily_chest_ad_view(p_telegram_user_id bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_day date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  v_claim_day date;
  v_views integer;
  v_claimed timestamptz;
BEGIN
  IF p_telegram_user_id IS NULL OR p_telegram_user_id <= 0 THEN
    RAISE EXCEPTION 'invalid_user' USING errcode = '22023';
  END IF;
  INSERT INTO public.daily_chest_claims(telegram_user_id, claim_day, ad_views)
  VALUES (p_telegram_user_id, v_day, 0)
  ON CONFLICT (telegram_user_id) DO UPDATE
    SET claim_day = v_day,
        ad_views = CASE WHEN public.daily_chest_claims.claim_day = v_day
                        THEN public.daily_chest_claims.ad_views ELSE 0 END,
        claimed_at = CASE WHEN public.daily_chest_claims.claim_day = v_day
                          THEN public.daily_chest_claims.claimed_at ELSE NULL END,
        updated_at = clock_timestamp();
  SELECT claim_day, ad_views, claimed_at INTO v_claim_day, v_views, v_claimed
  FROM public.daily_chest_claims WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  IF v_claim_day = v_day AND v_claimed IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_claimed', 'ad_views', v_views);
  END IF;
  IF v_views >= 5 THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'limit_reached', 'ad_views', v_views);
  END IF;
  UPDATE public.daily_chest_claims
  SET ad_views = v_views + 1, updated_at = clock_timestamp()
  WHERE telegram_user_id = p_telegram_user_id;
  RETURN jsonb_build_object('ok', true, 'ad_views', v_views + 1, 'required_ads', 5);
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_daily_chest(p_telegram_user_id bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_day date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  v_views integer := 0;
  v_claimed timestamptz;
  v_claim_day date;
  v_vip boolean := false;
  v_coins integer := 50 + floor(random() * 51)::integer;
  v_state jsonb;
  v_hints integer;
BEGIN
  IF p_telegram_user_id IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  INSERT INTO public.daily_chest_claims(telegram_user_id, claim_day, ad_views)
  VALUES (p_telegram_user_id, v_day, 0)
  ON CONFLICT (telegram_user_id) DO UPDATE
    SET claim_day = v_day,
        ad_views = CASE WHEN public.daily_chest_claims.claim_day = v_day
                        THEN public.daily_chest_claims.ad_views ELSE 0 END,
        claimed_at = CASE WHEN public.daily_chest_claims.claim_day = v_day
                          THEN public.daily_chest_claims.claimed_at ELSE NULL END,
        updated_at = now();
  SELECT claim_day, ad_views, claimed_at INTO v_claim_day, v_views, v_claimed
  FROM public.daily_chest_claims WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  IF v_claimed IS NOT NULL AND v_claim_day = v_day THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_claimed', 'ad_views', v_views);
  END IF;
  SELECT EXISTS(SELECT 1 FROM public.vip_entitlements
    WHERE telegram_user_id = p_telegram_user_id AND vip_until > now()) INTO v_vip;
  IF NOT v_vip AND v_views < 5 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'ads_required', 'ad_views', v_views, 'required_ads', 5);
  END IF;
  INSERT INTO public.player_progress(telegram_user_id, state, schema_version)
  VALUES (p_telegram_user_id, jsonb_build_object('coins', 0, 'inv', jsonb_build_object('l', 0)), 1)
  ON CONFLICT (telegram_user_id) DO NOTHING;
  SELECT state INTO v_state FROM public.player_progress
  WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  v_state := coalesce(v_state, '{}'::jsonb);
  v_state := jsonb_set(v_state, '{coins}',
    to_jsonb(greatest(0, coalesce((v_state->>'coins')::integer, 0)) + v_coins), true);
  v_state := jsonb_set(v_state, '{inv}',
    CASE WHEN jsonb_typeof(v_state->'inv') = 'object' THEN v_state->'inv' ELSE '{}'::jsonb END, true);
  v_hints := greatest(0, coalesce((v_state #>> '{inv,l}')::integer, 0)) + 1;
  v_state := jsonb_set(v_state, '{inv,l}', to_jsonb(v_hints), true);
  UPDATE public.player_progress SET state = v_state, updated_at = now()
  WHERE telegram_user_id = p_telegram_user_id;
  UPDATE public.daily_chest_claims
  SET claim_day = v_day, claimed_at = now(), updated_at = now()
  WHERE telegram_user_id = p_telegram_user_id;
  RETURN jsonb_build_object('ok', true, 'coins', v_coins, 'hints', 1,
    'total_hints', v_hints, 'ad_views', v_views, 'vip', v_vip, 'day', v_day);
END;
$function$;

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
  v_min_elapsed integer;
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
  IF p_words IS DISTINCT FROM v_session.expected_words THEN
    RAISE EXCEPTION 'level words mismatch' USING errcode = '22023';
  END IF;
  v_elapsed := extract(epoch FROM (clock_timestamp() - v_session.started_at))::integer;
  v_min_elapsed := greatest(10, cardinality(v_session.expected_words) * 4);
  IF v_elapsed < v_min_elapsed OR v_elapsed > 1800 THEN
    RAISE EXCEPTION 'invalid completion time' USING errcode = '22023';
  END IF;
  IF v_session.mode = 'expert' AND v_elapsed > 180 THEN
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

REVOKE ALL ON FUNCTION public.record_daily_chest_ad_view(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_daily_chest_ad_view(bigint) TO service_role;
REVOKE ALL ON FUNCTION public.claim_daily_chest(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_chest(bigint) TO service_role;
REVOKE ALL ON FUNCTION public.start_verified_level(bigint, text, integer, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_verified_level(bigint, text, integer, text[]) TO service_role;
REVOKE ALL ON FUNCTION public.complete_verified_level(bigint, uuid, text[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_verified_level(bigint, uuid, text[], integer) TO service_role;
REVOKE ALL ON FUNCTION public.process_player_referral(bigint, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_player_referral(bigint, bigint) TO service_role;
