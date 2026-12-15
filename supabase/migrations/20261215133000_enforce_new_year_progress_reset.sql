-- Enforce the reset for old/offline clients and require level 1 in each mode.
create or replace function public.save_player_progress(
  p_telegram_user_id bigint, p_state jsonb, p_first_name text, p_last_name text, p_username text
)
returns boolean
language plpgsql
set search_path = pg_catalog, public
as $function$
declare
  v_now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_client_updated_at bigint;
  v_state jsonb;
  v_wallet public.player_wallets%rowtype;
  v_verified public.player_verified_progress%rowtype;
  v_is_stale_reset boolean := false;
begin
  if p_telegram_user_id is null or p_state is null or jsonb_typeof(p_state) is distinct from 'object' then
    raise exception 'Invalid player progress payload';
  end if;
  if coalesce(p_state ->> '_localUpdatedAt', '') ~ '^[0-9]{1,16}$' then
    v_client_updated_at := (p_state ->> '_localUpdatedAt')::bigint;
  else
    v_client_updated_at := v_now_ms;
  end if;
  if v_client_updated_at > v_now_ms + 300000 then v_client_updated_at := v_now_ms; end if;

  insert into public.player_wallets(telegram_user_id, coins, inventory)
  values (p_telegram_user_id, 0, '{"l":0,"w":0,"p":0,"s":0}'::jsonb)
  on conflict (telegram_user_id) do nothing;
  select * into v_wallet from public.player_wallets
   where telegram_user_id = p_telegram_user_id for update;
  select * into v_verified from public.player_verified_progress
   where telegram_user_id = p_telegram_user_id;

  if found and v_verified.progress_reset_at is not null
     and v_client_updated_at <= floor(extract(epoch from v_verified.progress_reset_at) * 1000)::bigint then
    v_is_stale_reset := true;
  end if;

  if v_is_stale_reset then
    v_state := p_state - 'coins' - 'inv' - 'open' - 'openE' - 'stars' - 'starsE';
    if jsonb_typeof(v_state->'weeklyLeague')='object' then
      v_state := jsonb_set(v_state,'{weeklyLeague,points}','0'::jsonb,true);
    end if;
    v_client_updated_at := v_now_ms;
  else
    v_state := p_state - 'coins' - 'inv';
  end if;

  v_state := jsonb_set(v_state, '{coins}', to_jsonb(v_wallet.coins), true);
  v_state := jsonb_set(v_state, '{inv}', v_wallet.inventory, true);

  if found and (v_verified.completed_levels > 0 or v_verified.progress_reset_at is not null) then
    v_state := jsonb_set(v_state, '{open}', to_jsonb(greatest(0, v_verified.normal_level)), true);
    v_state := jsonb_set(v_state, '{openE}', to_jsonb(greatest(0, v_verified.expert_level)), true);
    v_state := jsonb_set(v_state, '{stars}', coalesce(v_verified.normal_stars, '{}'::jsonb), true);
    v_state := jsonb_set(v_state, '{starsE}', coalesce(v_verified.expert_stars, '{}'::jsonb), true);
  elsif v_is_stale_reset then
    v_state := jsonb_set(v_state, '{open}', '0'::jsonb, true);
    v_state := jsonb_set(v_state, '{openE}', '0'::jsonb, true);
    v_state := jsonb_set(v_state, '{stars}', '{}'::jsonb, true);
    v_state := jsonb_set(v_state, '{starsE}', '{}'::jsonb, true);
  end if;

  v_state := jsonb_set(v_state, '{_localUpdatedAt}', to_jsonb(v_now_ms), true);
  insert into public.player_progress (
    telegram_user_id, state, schema_version, created_at, updated_at,
    telegram_first_name, telegram_last_name, telegram_username
  ) values (
    p_telegram_user_id, v_state, 1, clock_timestamp(), clock_timestamp(),
    nullif(left(coalesce(p_first_name, ''), 64), ''),
    nullif(left(coalesce(p_last_name, ''), 64), ''),
    nullif(left(coalesce(p_username, ''), 32), '')
  )
  on conflict (telegram_user_id) do update
  set state=EXCLUDED.state, schema_version=EXCLUDED.schema_version,
      updated_at=clock_timestamp(),
      telegram_first_name=coalesce(EXCLUDED.telegram_first_name, public.player_progress.telegram_first_name),
      telegram_last_name=coalesce(EXCLUDED.telegram_last_name, public.player_progress.telegram_last_name),
      telegram_username=coalesce(EXCLUDED.telegram_username, public.player_progress.telegram_username)
  where case
    when coalesce(public.player_progress.state ->> '_localUpdatedAt', '') ~ '^[0-9]{1,16}$'
    then (public.player_progress.state ->> '_localUpdatedAt')::bigint
    else 0 end <= v_client_updated_at;
  return found;
end;
$function$;

create or replace function public.start_verified_level(
  p_telegram_user_id bigint, p_mode text, p_level_index integer, p_expected_words text[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_next integer;
  v_existing boolean;
  v_id uuid;
  v_recent integer;
  v_completed boolean;
  v_reset_at timestamptz;
  v_mode_stars jsonb;
begin
  if p_telegram_user_id is null or p_telegram_user_id <= 0
     or p_mode not in ('normal','expert')
     or p_level_index < 0 or p_level_index > 999
     or p_expected_words is null
     or cardinality(p_expected_words) not between 2 and 5 then
    raise exception 'invalid level request' using errcode='22023';
  end if;
  if exists (
    select 1 from unnest(p_expected_words) as w
    where w !~ '^[A-ZА-ЯЁІЇЄҐ]+$' or length(w) < 3 or length(w) > 9
  ) then
    raise exception 'invalid level words' using errcode='22023';
  end if;

  insert into public.player_verified_progress(telegram_user_id)
  values (p_telegram_user_id)
  on conflict (telegram_user_id) do nothing;

  select case when p_mode='normal' then normal_level else expert_level end,
         progress_reset_at,
         case when p_mode='normal' then normal_stars else expert_stars end
  into v_next, v_reset_at, v_mode_stars
  from public.player_verified_progress
  where telegram_user_id=p_telegram_user_id
  for update;

  if v_reset_at is not null and v_next=0
     and coalesce(v_mode_stars,'{}'::jsonb)='{}'::jsonb
     and p_level_index<>0 then
    raise exception 'New tournament starts from level one' using errcode='23505';
  end if;

  select exists(
    select 1 from public.player_level_sessions
    where telegram_user_id=p_telegram_user_id and mode=p_mode
  ) into v_existing;

  if v_existing and p_level_index <> v_next then
    select exists(
      select 1 from public.player_level_sessions
      where telegram_user_id=p_telegram_user_id
        and mode=p_mode and completed_at is not null
    ) into v_completed;
    if not v_completed then
      if v_reset_at is not null then
        raise exception 'New tournament starts from level one' using errcode='23505';
      end if;
      update public.player_verified_progress
      set normal_level = case when p_mode='normal' then p_level_index else normal_level end,
          expert_level = case when p_mode='expert' then p_level_index else expert_level end,
          updated_at = now()
      where telegram_user_id=p_telegram_user_id;
      v_next := p_level_index;
    else
      raise exception 'verified levels must be completed in order' using errcode='23505';
    end if;
  end if;

  if not v_existing then
    if v_reset_at is not null and p_level_index<>v_next then
      raise exception 'New tournament starts from level one' using errcode='23505';
    end if;
    update public.player_verified_progress
    set normal_level = case when p_mode='normal' then p_level_index else normal_level end,
        expert_level = case when p_mode='expert' then p_level_index else expert_level end,
        updated_at = now()
    where telegram_user_id=p_telegram_user_id;
  end if;

  select session_id into v_id
  from public.player_level_sessions
  where telegram_user_id=p_telegram_user_id
    and mode=p_mode and level_index=p_level_index
    and completed_at is null and started_at > now()-interval '30 minutes'
  order by started_at desc limit 1;
  if v_id is not null then return v_id; end if;

  select count(*) into v_recent
  from public.player_level_sessions
  where telegram_user_id=p_telegram_user_id
    and started_at > now()-interval '1 minute';
  if v_recent >= 10 then
    raise exception 'too many level starts' using errcode='54000';
  end if;

  insert into public.player_level_sessions(telegram_user_id,mode,level_index,expected_words)
  values (p_telegram_user_id,p_mode,p_level_index,p_expected_words)
  returning session_id into v_id;
  return v_id;
end
$function$;
