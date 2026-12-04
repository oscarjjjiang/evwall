-- Neutral defaults for a brand-new Electrathon team (existing custom values are kept).
update public.club_settings
set tagline = 'Our Electrathon team: tracks, tasks and proof in one place.'
where tagline = 'Tracks, tasks and proof for build clubs';

alter table public.club_settings
  alter column tagline set default 'Our Electrathon team: tracks, tasks and proof in one place.';
