create table if not exists public.duel_invitations (
  id uuid primary key default gen_random_uuid(),
  inviter_telegram_id bigint not null,
  inviter_first_name text not null default '',
  inviter_username text,
  invitee_telegram_id bigint,
  stake integer not null default 0 check (stake in (0,10,50)),
  level_index integer not null check (level_index >= 0),
  mode text not null check (mode in ('normal','expert')),
  status text not null default 'pending' check (status in ('pending','accepted','completed','declined','expired')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  updated_at timestamptz not null default now(),
  check (invitee_telegram_id is null or invitee_telegram_id <> inviter_telegram_id)
);
create index if not exists duel_invitations_inviter_created_idx on public.duel_invitations (inviter_telegram_id, created_at desc);
create index if not exists duel_invitations_invitee_created_idx on public.duel_invitations (invitee_telegram_id, created_at desc);
alter table public.duel_invitations enable row level security;
revoke all on public.duel_invitations from anon, authenticated;
grant all on public.duel_invitations to service_role;
