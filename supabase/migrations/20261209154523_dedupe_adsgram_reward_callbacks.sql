
ALTER TABLE public.daily_chest_claims
  ADD COLUMN IF NOT EXISTS last_ad_view_at timestamptz;

CREATE OR REPLACE FUNCTION public.record_daily_chest_ad_view(p_telegram_user_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_day date := (clock_timestamp() AT TIME ZONE 'UTC')::date;
  v_claim_day date;
  v_views integer;
  v_claimed timestamptz;
  v_last_view timestamptz;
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
        last_ad_view_at = CASE WHEN public.daily_chest_claims.claim_day = v_day
                               THEN public.daily_chest_claims.last_ad_view_at ELSE NULL END,
        updated_at = clock_timestamp();
  SELECT claim_day, ad_views, claimed_at, last_ad_view_at
    INTO v_claim_day, v_views, v_claimed, v_last_view
  FROM public.daily_chest_claims WHERE telegram_user_id = p_telegram_user_id FOR UPDATE;
  IF v_claim_day = v_day AND v_claimed IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_claimed', 'ad_views', v_views);
  END IF;
  -- AdsGram Reward URL has no transaction id. Ignore immediate duplicate callbacks/retries.
  IF v_last_view IS NOT NULL AND v_last_view > clock_timestamp() - interval '5 seconds' THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'ad_views', v_views, 'required_ads', 5);
  END IF;
  IF v_views >= 5 THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'limit_reached', 'ad_views', v_views);
  END IF;
  UPDATE public.daily_chest_claims
  SET ad_views = v_views + 1, last_ad_view_at = clock_timestamp(), updated_at = clock_timestamp()
  WHERE telegram_user_id = p_telegram_user_id;
  RETURN jsonb_build_object('ok', true, 'ad_views', v_views + 1, 'required_ads', 5);
END;
$function$;

REVOKE ALL ON FUNCTION public.record_daily_chest_ad_view(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_daily_chest_ad_view(bigint) TO service_role;
