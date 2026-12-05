alter table public.player_progress
  add column if not exists telegram_first_name text,
  add column if not exists telegram_last_name text,
  add column if not exists telegram_username text;

comment on column public.player_progress.telegram_first_name is 'First name from verified Telegram Mini App initData';
comment on column public.player_progress.telegram_last_name is 'Last name from verified Telegram Mini App initData';
comment on column public.player_progress.telegram_username is 'Username from verified Telegram Mini App initData';
