CREATE OR REPLACE FUNCTION public.start_verified_level(
  p_telegram_user_id bigint,
  p_mode text,
  p_level_index integer,
  p_expected_words text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_next integer;
  v_existing boolean;
  v_id uuid;
  v_recent integer;
  v_completed boolean;
BEGIN
  IF p_telegram_user_id IS NULL OR p_telegram_user_id <= 0
     OR p_mode NOT IN ('normal','expert')
     OR p_level_index < 0 OR p_level_index > 999
     OR p_expected_words IS NULL
     OR cardinality(p_expected_words) NOT BETWEEN 2 AND 5 THEN
    RAISE EXCEPTION 'invalid level request' USING errcode='22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(p_expected_words) AS w
    WHERE w !~ '^[A-ZА-ЯІЇЄҐ]+$' OR length(w) < 3 OR length(w) > 9
  ) THEN
    RAISE EXCEPTION 'invalid level words' USING errcode='22023';
  END IF;

  INSERT INTO public.player_verified_progress(telegram_user_id)
  VALUES (p_telegram_user_id)
  ON CONFLICT (telegram_user_id) DO NOTHING;

  SELECT CASE WHEN p_mode='normal' THEN normal_level ELSE expert_level END
  INTO v_next
  FROM public.player_verified_progress
  WHERE telegram_user_id=p_telegram_user_id
  FOR UPDATE;

  SELECT EXISTS(
    SELECT 1 FROM public.player_level_sessions
    WHERE telegram_user_id=p_telegram_user_id AND mode=p_mode
  ) INTO v_existing;

  IF v_existing AND p_level_index <> v_next THEN
    SELECT EXISTS(
      SELECT 1 FROM public.player_level_sessions
      WHERE telegram_user_id=p_telegram_user_id
        AND mode=p_mode
        AND completed_at IS NOT NULL
    ) INTO v_completed;

    -- Legacy/local progress may be ahead of the server only when this mode
    -- has never had a successfully verified completion. Align once, without
    -- altering any already verified progression.
    IF NOT v_completed THEN
      UPDATE public.player_verified_progress
      SET normal_level = CASE WHEN p_mode='normal' THEN p_level_index ELSE normal_level END,
          expert_level = CASE WHEN p_mode='expert' THEN p_level_index ELSE expert_level END,
          updated_at = now()
      WHERE telegram_user_id=p_telegram_user_id;
      v_next := p_level_index;
    ELSE
      RAISE EXCEPTION 'verified levels must be completed in order' USING errcode='23505';
    END IF;
  END IF;

  IF NOT v_existing THEN
    UPDATE public.player_verified_progress
    SET normal_level = CASE WHEN p_mode='normal' THEN p_level_index ELSE normal_level END,
        expert_level = CASE WHEN p_mode='expert' THEN p_level_index ELSE expert_level END,
        updated_at = now()
    WHERE telegram_user_id=p_telegram_user_id;
  END IF;

  SELECT session_id INTO v_id
  FROM public.player_level_sessions
  WHERE telegram_user_id=p_telegram_user_id
    AND mode=p_mode
    AND level_index=p_level_index
    AND completed_at IS NULL
    AND started_at > now()-interval '30 minutes'
  ORDER BY started_at DESC
  LIMIT 1;

  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;

  SELECT count(*) INTO v_recent
  FROM public.player_level_sessions
  WHERE telegram_user_id=p_telegram_user_id
    AND started_at > now()-interval '1 minute';

  IF v_recent >= 10 THEN
    RAISE EXCEPTION 'too many level starts' USING errcode='54000';
  END IF;

  INSERT INTO public.player_level_sessions(
    telegram_user_id,mode,level_index,expected_words
  )
  VALUES (p_telegram_user_id,p_mode,p_level_index,p_expected_words)
  RETURNING session_id INTO v_id;

  RETURN v_id;
END
$function$;