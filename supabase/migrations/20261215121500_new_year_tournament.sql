create table if not exists public.new_year_tournament (
  id smallint primary key default 1 check (id = 1),
  title text not null default 'Новогодний турнир 2027',
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default '2027-01-01 00:00:00+02',
  status text not null default 'active' check (status in ('active','finished')),
  created_at timestamptz not null default now()
);
insert into public.new_year_tournament (id, title, starts_at, ends_at, status)
values (1, 'Новогодний турнир 2027', now(), '2027-01-01 00:00:00+02', 'active')
on conflict (id) do nothing;
alter table public.new_year_tournament enable row level security;
revoke all on public.new_year_tournament from anon, authenticated;
