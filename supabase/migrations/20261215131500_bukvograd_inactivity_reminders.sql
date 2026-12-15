create extension if not exists pg_net with schema extensions;

create table if not exists public.player_inactivity_reminders (
  telegram_user_id bigint primary key,
  activity_updated_at timestamptz not null,
  last_attempt_at timestamptz,
  last_sent_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.player_inactivity_reminders enable row level security;
revoke all on public.player_inactivity_reminders from public, anon, authenticated;

create or replace function public.take_inactivity_reminder_batch()
returns table(telegram_user_id bigint)
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  insert into public.player_inactivity_reminders as r
    (telegram_user_id,activity_updated_at,last_attempt_at,last_sent_at,updated_at)
  select p.telegram_user_id,p.updated_at,null,null,clock_timestamp()
  from public.player_progress p
  where p.updated_at <= clock_timestamp()-interval '24 hours'
  on conflict(telegram_user_id) do update
    set activity_updated_at=excluded.activity_updated_at,
        last_attempt_at=null,last_sent_at=null,updated_at=clock_timestamp()
    where r.activity_updated_at is distinct from excluded.activity_updated_at;

  return query
  with due as (
    select r.telegram_user_id
    from public.player_inactivity_reminders r
    join public.player_progress p on p.telegram_user_id=r.telegram_user_id
    where p.updated_at <= clock_timestamp()-interval '24 hours'
      and r.activity_updated_at=p.updated_at
      and (r.last_attempt_at is null or r.last_attempt_at <= clock_timestamp()-interval '7 days')
    order by p.updated_at asc limit 100 for update of r skip locked
  ), marked as (
    update public.player_inactivity_reminders r
    set last_attempt_at=clock_timestamp(),updated_at=clock_timestamp()
    from due where r.telegram_user_id=due.telegram_user_id
    returning r.telegram_user_id
  )
  select marked.telegram_user_id from marked;
end; $$;
revoke all on function public.take_inactivity_reminder_batch() from public,anon,authenticated;
grant execute on function public.take_inactivity_reminder_batch() to service_role;

create or replace function public.mark_inactivity_reminder_sent(p_telegram_user_id bigint)
returns void language sql security definer set search_path=pg_catalog,public as $$
  update public.player_inactivity_reminders
  set last_sent_at=clock_timestamp(),updated_at=clock_timestamp()
  where telegram_user_id=p_telegram_user_id;
$$;
revoke all on function public.mark_inactivity_reminder_sent(bigint) from public,anon,authenticated;
grant execute on function public.mark_inactivity_reminder_sent(bigint) to service_role;

create or replace function public.verify_inactivity_cron_secret(p_secret text)
returns boolean language sql security definer set search_path=pg_catalog,public,vault as $$
  select coalesce((select decrypted_secret=p_secret
    from vault.decrypted_secrets where name='bukvograd_inactivity_cron_secret'),false);
$$;
revoke all on function public.verify_inactivity_cron_secret(text) from public,anon,authenticated;
grant execute on function public.verify_inactivity_cron_secret(text) to service_role;

select vault.create_secret(encode(gen_random_bytes(32),'hex'),'bukvograd_inactivity_cron_secret')
where not exists(select 1 from vault.decrypted_secrets where name='bukvograd_inactivity_cron_secret');
select vault.create_secret('https://pvfptzqevtgaxdohgjyi.supabase.co','bukvograd_project_url')
where not exists(select 1 from vault.decrypted_secrets where name='bukvograd_project_url');

select cron.schedule(
  'bukvograd-inactivity-reminders',
  '15 * * * *',
  $job$
  select net.http_post(
    url:=(select decrypted_secret from vault.decrypted_secrets where name='bukvograd_project_url')||'/functions/v1/process-inactivity-reminders',
    headers:=jsonb_build_object(
      'Content-Type','application/json',
      'x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='bukvograd_inactivity_cron_secret')
    ),
    body:='{}'::jsonb,
    timeout_milliseconds:=10000
  );
  $job$
);