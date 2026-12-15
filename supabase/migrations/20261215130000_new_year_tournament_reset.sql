-- New Year tournament: reset only level/rating progress, never wallets or purchases.
alter table public.new_year_tournament
  add column if not exists reset_at timestamptz,
  add column if not exists reset_done_at timestamptz;

update public.new_year_tournament
set starts_at = '2026-12-15 22:00:00+00'::timestamptz,
    ends_at = '2026-12-31 22:00:00+00'::timestamptz,
    reset_at = '2026-12-15 21:59:00+00'::timestamptz,
    reset_done_at = null,
    status = 'active',
    title = 'Новогодний турнир 2027'
where id = 1;

create or replace function public.reset_new_year_progress()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_cfg public.new_year_tournament%rowtype;
  v_count_progress bigint := 0;
  v_count_verified bigint := 0;
  v_count_sessions bigint := 0;
  v_reset_time timestamptz;
begin
  select * into v_cfg from public.new_year_tournament where id=1 for update;
  if not found then raise exception 'Tournament configuration missing'; end if;
  if v_cfg.reset_done_at is not null then
    return jsonb_build_object('ok',true,'already_reset',true,'reset_at',v_cfg.reset_done_at);
  end if;
  if v_cfg.reset_at is null or clock_timestamp() < v_cfg.reset_at then
    return jsonb_build_object('ok',false,'not_due',true,'reset_at',v_cfg.reset_at);
  end if;

  v_reset_time := clock_timestamp();

  update public.player_verified_progress
  set normal_level=0, expert_level=0, normal_stars='{}'::jsonb,
      expert_stars='{}'::jsonb, completed_levels=0,
      progress_reset_at=v_reset_time, updated_at=v_reset_time;
  get diagnostics v_count_verified = row_count;

  insert into public.player_verified_progress
    (telegram_user_id, normal_level, expert_level, normal_stars, expert_stars,
     verified_coins, completed_levels, progress_reset_at, updated_at)
  select p.telegram_user_id,0,0,'{}'::jsonb,'{}'::jsonb,0,0,v_reset_time,v_reset_time
  from public.player_progress p
  where not exists (
    select 1 from public.player_verified_progress v
    where v.telegram_user_id=p.telegram_user_id
  )
  on conflict (telegram_user_id) do nothing;

  update public.player_progress
  set state =
    jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            case
              when jsonb_typeof(state->'weeklyLeague')='object'
                then jsonb_set(state,'{weeklyLeague,points}','0'::jsonb,true)
              else state
            end,
            '{open}','0'::jsonb,true
          ),
          '{openE}','0'::jsonb,true
        ),
        '{stars}','{}'::jsonb,true
      ),
      '{starsE}','{}'::jsonb,true
    ) || jsonb_build_object('_localUpdatedAt', floor(extract(epoch from v_reset_time)*1000)::bigint),
      updated_at=v_reset_time;
  get diagnostics v_count_progress = row_count;

  delete from public.player_level_sessions where duel_id is null;
  get diagnostics v_count_sessions = row_count;

  update public.new_year_tournament set reset_done_at=v_reset_time where id=1;

  return jsonb_build_object('ok',true,'already_reset',false,'reset_at',v_reset_time,
    'player_progress_rows',v_count_progress,'verified_progress_rows',v_count_verified,
    'deleted_non_duel_sessions',v_count_sessions);
end;
$function$;

revoke all on function public.reset_new_year_progress() from public, anon, authenticated;

-- Keep all non-progression data on stale clients after the scheduled reset.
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

  if found and v_verified.completed_levels > 0 then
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

select cron.unschedule(jobid) from cron.job where jobname='bukvograd-new-year-progress-reset';
select cron.schedule('bukvograd-new-year-progress-reset','59 21 15 12 *',
  'select public.reset_new_year_progress();');
