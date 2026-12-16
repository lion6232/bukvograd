alter table public.player_progress
  add column if not exists preferred_language text;

update public.player_progress
set preferred_language = case
  when state->>'lang' in ('ru','uk','en') then state->>'lang'
  else 'ru'
end
where preferred_language is null;

alter table public.player_progress
  add constraint player_progress_preferred_language_check
  check (preferred_language in ('ru','uk','en'));

comment on column public.player_progress.preferred_language is
  'Player-selected Bukvograd interface language, synced from the Mini App.';
