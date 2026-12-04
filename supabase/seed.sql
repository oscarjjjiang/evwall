-- =============================================================================
-- EVWall SAMPLE DATA, for development and testing only.
--
-- Creates 5 sample logins that all share the password:   evwall-dev-123
--   admin@evwall.test           Sam Rivera   admin   senior
--   lead.build@evwall.test      Jordan Lee   lead    senior  (Build)
--   lead.outreach@evwall.test   Priya Shah   lead    senior  (Outreach, Media)
--   member@evwall.test          Chris Park   member  senior  (Build, Media)
--   junior@evwall.test          Mia Chen     member  junior  (Education, Build)
--
-- DELETE these accounts (Dashboard -> Authentication -> Users) before real
-- members start using the project: the password is public in this file.
--
-- Dates are relative to the day you run it, so the Weekly Review always has
-- something overdue, something due this week, and something blocked.
-- Safe to re-run: everything uses fixed ids + "on conflict do nothing".
-- =============================================================================

-- ----- Users ------------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@evwall.test',         'Sam Rivera'),
      ('a0000000-0000-4000-8000-000000000002'::uuid, 'lead.build@evwall.test',    'Jordan Lee'),
      ('a0000000-0000-4000-8000-000000000003'::uuid, 'lead.outreach@evwall.test', 'Priya Shah'),
      ('a0000000-0000-4000-8000-000000000004'::uuid, 'member@evwall.test',        'Chris Park'),
      ('a0000000-0000-4000-8000-000000000005'::uuid, 'junior@evwall.test',        'Mia Chen')
    ) as t(id, email, full_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('evwall-dev-123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u.full_name), now(), now(),
      '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    ) on conflict (provider_id, provider) do nothing;
  end loop;
end $$;

-- Profiles were created by the on_auth_user_created trigger; set roles/teams.
update public.profiles p set role = v.role::public.app_role, team = v.team::public.team_kind
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin',  'senior'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'lead',   'senior'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'lead',   'senior'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'member', 'senior'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'member', 'junior')
) as v(id, role, team)
where p.id = v.id;

insert into public.track_members (profile_id, track_id)
select v.profile_id, t.id
from (values
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'build'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'outreach'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'media'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'build'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'media'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'education'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'build')
) as v(profile_id, slug)
join public.tracks t on t.slug = v.slug
on conflict do nothing;

-- ----- Sponsors -----------------------------------------------------------------
insert into public.sponsors (id, name, support_type, amount, in_kind_description, status, notes) values
  ('c0000000-0000-4000-8000-000000000001', 'Northside Credit Union', 'cash',    500.00, null,
   'committed', 'Wants their logo on the nose cone and a thank-you post.'),
  ('c0000000-0000-4000-8000-000000000002', 'Valley Hardware',        'in_kind', null,
   'Crimp tool, fasteners, 20% discount on materials', 'received', 'Happy to be featured in our build videos.')
on conflict (id) do nothing;

insert into public.sponsor_contacts (id, sponsor_id, contact_name, email, phone) values
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Dana Morales', 'dana@example.com', null),
  ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Lee Novak',    'lee@example.com',  '555-0142')
on conflict (id) do nothing;

-- ----- Tasks --------------------------------------------------------------------
-- start/due are day offsets from today.
insert into public.tasks (id, track_id, title, description, definition_of_done, owner_id, backup_id,
                          start_date, due_date, stage, car_part, sponsor_id, created_by)
select v.id, t.id, v.title, v.description, v.dod, v.owner_id, v.backup_id,
       current_date + v.start_off, current_date + v.due_off, v.stage::public.task_stage,
       v.car_part, v.sponsor_id, v.created_by
from (values
  -- Build
  ('b0000000-0000-4000-8000-000000000001'::uuid, 'build', 'Finalize motor mount CAD',
   'Update the motor mount in Onshape so it fits the new 11-tooth sprocket.',
   'Onshape link shared, drawing exported as PDF, checked by Jordan.',
   'a0000000-0000-4000-8000-000000000004'::uuid, 'a0000000-0000-4000-8000-000000000002'::uuid,
   -14, 3, 'in_progress', 'Drivetrain'::text, null::uuid, 'a0000000-0000-4000-8000-000000000002'::uuid),
  ('b0000000-0000-4000-8000-000000000002', 'build', 'Wire battery pack harness',
   'Build the main harness from battery to controller with the 50 A fuse.',
   'Harness installed, continuity tested, photo of finished wiring uploaded.',
   'a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004',
   -3, 10, 'not_started', 'Electrical', 'c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002'),
  ('b0000000-0000-4000-8000-000000000003', 'build', 'Brake test on the hill',
   'Run three stops from top speed on the school hill and record stopping distance.',
   'Three stopping distances recorded in the test log, video uploaded.',
   'a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000005',
   -10, -2, 'in_review', 'Brakes', null, 'a0000000-0000-4000-8000-000000000002'),
  ('b0000000-0000-4000-8000-000000000004', 'build', 'Apply sponsor decals to body panels',
   'Print and apply sponsor decals once logo files arrive from Outreach.',
   'All committed sponsor logos on the body; photo of each side uploaded.',
   'a0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000004',
   7, 14, 'not_started', 'Body', 'c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002'),
  ('b0000000-0000-4000-8000-000000000005', 'build', 'Measure and log car weight',
   'Weigh the car without driver on the shop scale.',
   'Weight recorded in the spec sheet with a photo of the scale.',
   'a0000000-0000-4000-8000-000000000004', null,
   -20, -15, 'in_review', 'Chassis', null, 'a0000000-0000-4000-8000-000000000002'),
  -- Outreach
  ('b0000000-0000-4000-8000-000000000006', 'outreach', 'Send thank-you and photos to Valley Hardware',
   'Email Lee a thank-you with two photos of their parts in use.',
   'Email sent (screenshot or link to sent message attached).',
   'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004',
   0, 4, 'not_started', null, 'c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000007', 'outreach', 'Get logo files from Northside CU',
   'Ask Dana for vector logo files (SVG or PDF) for decals and posts.',
   'Logo files saved in the shared Drive folder, linked here.',
   'a0000000-0000-4000-8000-000000000003', null,
   -5, 2, 'in_progress', null, 'c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000008', 'outreach', 'Draft 2027 sponsor packet',
   'One-page packet: who we are, what sponsorship buys, last season results.',
   'PDF draft reviewed by an admin and linked here.',
   'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   3, 30, 'not_started', null, null, 'a0000000-0000-4000-8000-000000000003'),
  -- Media
  ('b0000000-0000-4000-8000-000000000009', 'media', 'Post sponsor thank-you for Northside CU',
   'Photo of the car with their decal + caption thanking them.',
   'Post is live; link added as proof.',
   'a0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000003',
   14, 17, 'not_started', null, 'c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000010', 'media', 'Film first track test',
   'Film the first full-lap test from two angles.',
   'Raw clips uploaded to the Drive folder and a 30-second cut linked here.',
   'a0000000-0000-4000-8000-000000000004', null,
   -2, 5, 'in_progress', null, null, 'a0000000-0000-4000-8000-000000000003'),
  -- Education
  ('b0000000-0000-4000-8000-000000000011', 'education', 'Run CAD module session 1',
   'Teach juniors sketches, extrudes and constraints in Onshape.',
   'Session held; attendance list and slides linked here.',
   'a0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000002',
   -7, 1, 'in_progress', null, null, 'a0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000012', 'education', 'Write the Simulation module challenge',
   'Design a beginner FEA challenge using our real motor mount.',
   'Challenge text + starter file added to the Simulation course.',
   'a0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001',
   2, 21, 'not_started', null, null, 'a0000000-0000-4000-8000-000000000001')
) as v(id, slug, title, description, dod, owner_id, backup_id, start_off, due_off, stage, car_part, sponsor_id, created_by)
join public.tracks t on t.slug = v.slug
on conflict (id) do nothing;

-- A blocked task (for the Weekly Review)
update public.tasks
   set is_blocked = true,
       blocked_reason = 'Waiting for the crimp tool from Valley Hardware',
       blocked_by = 'a0000000-0000-4000-8000-000000000004'
 where id = 'b0000000-0000-4000-8000-000000000002' and not is_blocked;

-- Tasks where the lead switched on "Require proof before Done"
update public.tasks set proof_required = true
 where id in ('b0000000-0000-4000-8000-000000000001',   -- motor mount CAD
              'b0000000-0000-4000-8000-000000000003',   -- brake test
              'b0000000-0000-4000-8000-000000000005');  -- car weight

-- A Done task: proof first, then the stage change (the trigger checks this order)
insert into public.task_proof (id, task_id, kind, url, caption, uploaded_by) values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000005', 'url',
   'https://example.com/evwall/weigh-in-photo', 'Scale reading: 68.4 kg without driver',
   'a0000000-0000-4000-8000-000000000004')
on conflict (id) do nothing;

update public.tasks set stage = 'done'
 where id = 'b0000000-0000-4000-8000-000000000005' and stage <> 'done';

-- ----- Cross-track links (the sponsor-logo chain + the crimp tool) --------------------
insert into public.task_links (task_a, task_b, note, created_by) values
  ('b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000004', 'Logo files are needed to print decals', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000009', 'Post needs a photo of the decal on the car', 'a0000000-0000-4000-8000-000000000003'),
  ('b0000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000002', 'Thank-you should show the harness built with their tool', 'a0000000-0000-4000-8000-000000000003')
on conflict (task_a, task_b) do nothing;

-- ----- Meetings ------------------------------------------------------------------
-- Times are entered in the club's time zone. Change 'America/Los_Angeles' if needed;
-- the app shows them in each viewer's own time zone.
insert into public.meetings (title, starts_at, location, agenda, created_by)
select v.title, ((current_date + v.day_off) + v.at_time) at time zone 'America/Los_Angeles', v.location, v.agenda,
       'a0000000-0000-4000-8000-000000000001'
from (values
  ('Weekly build night', 2, time '15:30', 'Shop room 104', 'Blocked tasks first, then motor mount review.'),
  ('Sponsor update',     5, time '12:15', 'Library study room', 'Northside logo status, 2027 packet outline.'),
  ('Weekly build night', 9, time '15:30', 'Shop room 104', 'Harness install, first track test plan.')
) as v(title, day_off, at_time, location, agenda)
where not exists (select 1 from public.meetings);

-- ----- Junior courses ---------------------------------------------------------------
insert into public.courses (id, position, title, summary) values
  ('d0000000-0000-4000-8000-000000000001', 1, 'CAD',             'Model real car parts in Onshape: sketches, constraints, assemblies.'),
  ('d0000000-0000-4000-8000-000000000002', 2, 'Simulation',      'Check if a part is strong enough before we cut metal (intro FEA).'),
  ('d0000000-0000-4000-8000-000000000003', 3, 'Electronics',     'Voltage, current, batteries, fuses and how our drive system is wired.'),
  ('d0000000-0000-4000-8000-000000000004', 4, 'Design report',   'Final project: design a car subsystem and write it up like engineers do.')
on conflict (id) do nothing;

insert into public.course_items (course_id, kind, title, url, description, position)
select v.course_id, v.kind::public.course_item_kind, v.title, v.url, v.description, v.position
from (values
  ('d0000000-0000-4000-8000-000000000001'::uuid, 'material',  'Onshape Learning Center', 'https://learn.onshape.com/'::text,
   'Free self-paced CAD courses. Start with "Introduction to Onshape".', 1),
  ('d0000000-0000-4000-8000-000000000001', 'challenge', 'Model a wheel hub', null,
   'Model a hub with 5 bolt holes on a 100 mm circle. Share your Onshape link.', 2),
  ('d0000000-0000-4000-8000-000000000002', 'material',  'Finite element method (overview)', 'https://en.wikipedia.org/wiki/Finite_element_method',
   'What simulation software is doing under the hood.', 1),
  ('d0000000-0000-4000-8000-000000000002', 'challenge', 'Stress-test a bracket', null,
   'Apply a 500 N load to a motor-mount bracket. Screenshot the stress plot and explain where it would fail.', 2),
  ('d0000000-0000-4000-8000-000000000003', 'material',  'Voltage, Current, Resistance, and Ohm''s Law', 'https://learn.sparkfun.com/tutorials/voltage-current-resistance-and-ohms-law',
   'The basics every wiring task depends on.', 1),
  ('d0000000-0000-4000-8000-000000000003', 'challenge', 'Size the main fuse', null,
   'Given our motor''s peak current, pick a fuse rating and explain your reasoning in 3 sentences.', 2),
  ('d0000000-0000-4000-8000-000000000004', 'material',  'Electrathon America', 'https://www.electrathonamerica.org/',
   'Rules and past events: read the vehicle requirements before designing.', 1),
  ('d0000000-0000-4000-8000-000000000004', 'challenge', 'One-page design report', null,
   'Pick one subsystem (brakes, steering, body). Write: goal, constraints, options, decision, test plan.', 2)
) as v(course_id, kind, title, url, description, position)
where not exists (select 1 from public.course_items);

-- ----- Club settings for the demo -----------------------------------------------------
update public.club_settings
   set club_name = 'Demo Electrathon Club',
       tagline   = 'We design, build and race an electric car.'
 where id;
