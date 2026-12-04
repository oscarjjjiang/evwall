-- =============================================================================
-- Make EVWall usable by any club, and support member management.
--   * Track behaviour comes from flags, not hard-coded names:
--       tracks.has_parts     -> tasks in this track can name a part/subsystem
--       tracks.is_education  -> leads of this track manage courses
--   * club_settings: one row with the club's name, tagline, week start
--   * profiles.email / profiles.is_active for the Members page
-- =============================================================================

-- ----- Track flags -------------------------------------------------------------
alter table public.tracks
  add column has_parts    boolean not null default false,
  add column is_education boolean not null default false;

update public.tracks set has_parts    = true where slug = 'build';
update public.tracks set is_education = true where slug = 'education';

create or replace function public.check_car_part()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.car_part is null or trim(new.car_part) = '' then
    new.car_part := null;
  elsif not coalesce((select has_parts from public.tracks where id = new.track_id), false) then
    raise exception 'A part can only be set on tracks that track parts (for example Build).'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.is_education_lead()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.track_members tm on tm.profile_id = p.id
    join public.tracks t on t.id = tm.track_id
    where p.id = auth.uid() and p.role = 'lead' and t.is_education
  );
$$;

drop policy "courses: education leads and admins write" on public.courses;
create policy "courses: education leads and admins write"
  on public.courses for all to authenticated
  using (public.is_admin() or public.is_education_lead())
  with check (public.is_admin() or public.is_education_lead());

drop policy "course_items: education leads and admins write" on public.course_items;
create policy "course_items: education leads and admins write"
  on public.course_items for all to authenticated
  using (public.is_admin() or public.is_education_lead())
  with check (public.is_admin() or public.is_education_lead());

drop function public.is_lead_of_slug(text);

-- ----- Profiles: email + active flag ---------------------------------------------
-- Email is visible to logged-in members so everyone knows how to reach
-- the owner/backup of a task ("who do I ask?").
alter table public.profiles
  add column email     text,
  add column is_active boolean not null default true;

update public.profiles p set email = u.email from auth.users u where u.id = p.id;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
          new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- Non-admins may change only their own display name.
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = '' as $$
declare
  self_editable constant text[] := array['full_name', 'updated_at'];
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if not public.is_admin()
     and (to_jsonb(new) - self_editable) is distinct from (to_jsonb(old) - self_editable) then
    raise exception 'You can only change your own name. Ask an admin to change roles, teams or tracks.'
      using errcode = '42501';
  end if;

  if old.role = 'admin' and new.role <> 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'The club must always have at least one admin.' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ----- Club settings (single row) ---------------------------------------------------
create table public.club_settings (
  id              boolean primary key default true check (id),   -- forces exactly one row
  club_name       text not null default 'Our Club',
  tagline         text not null default '',
  week_starts_on  smallint not null default 1 check (week_starts_on between 0 and 6), -- 0=Sun, 1=Mon
  updated_at      timestamptz not null default now()
);
insert into public.club_settings (club_name, tagline)
values ('EVWall', 'Tracks, tasks and proof for build clubs')
on conflict do nothing;

create trigger set_updated_at before update on public.club_settings
  for each row execute function public.set_updated_at();

alter table public.club_settings enable row level security;

-- The login page shows the club name, so logged-out visitors may read it.
create policy "club_settings: anyone reads"
  on public.club_settings for select to anon, authenticated using (true);
create policy "club_settings: admin updates"
  on public.club_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.club_settings to anon, authenticated;
grant update on public.club_settings to authenticated;
