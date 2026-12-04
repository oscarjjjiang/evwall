-- =============================================================================
-- EVWall functions and triggers: the rules that must hold no matter which
-- client (web app, SQL editor, future MCP server) touches the data.
--
-- Two kinds of functions:
--   * SECURITY DEFINER: runs with the owner's rights, so it can look things
--     up even where RLS would hide them. Used for permission helpers and for
--     writing the activity log. Always paired with `set search_path = ''` so
--     nobody can hijack it with look-alike tables.
--   * Normal (security invoker): runs as the caller. The guard triggers use
--     this so `current_user` tells us WHO is calling ('authenticated' for app
--     users, 'postgres'/'service_role' for trusted server-side code).
-- =============================================================================

-- ----- Generic: keep updated_at fresh ----------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.profiles         for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.tracks           for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sponsors         for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sponsor_contacts for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.tasks            for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.meetings         for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.courses          for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.course_items     for each row execute function public.set_updated_at();

-- ----- Permission helpers (used by RLS policies) ------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_lead()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'lead');
$$;

-- A lead leads every track they are a member of.
create or replace function public.is_lead_of(p_track_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.track_members tm on tm.profile_id = p.id
    where p.id = auth.uid() and p.role = 'lead' and tm.track_id = p_track_id
  );
$$;

create or replace function public.is_lead_of_slug(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.track_members tm on tm.profile_id = p.id
    join public.tracks t on t.id = tm.track_id
    where p.id = auth.uid() and p.role = 'lead' and t.slug = p_slug
  );
$$;

-- Admin, or lead of the task's track: may change anything on the task.
create or replace function public.can_manage_task(p_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.tasks t where t.id = p_task_id and public.is_lead_of(t.track_id)
  );
$$;

-- can_manage_task, or owner/backup: may move stage, block/unblock, add proof.
create or replace function public.can_edit_task(p_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_manage_task(p_task_id) or exists (
    select 1 from public.tasks t
    where t.id = p_task_id and auth.uid() in (t.owner_id, t.backup_id)
  );
$$;

-- ----- New login -> profile ---------------------------------------------------
-- Role and team are NOT read from sign-up metadata, because a user can put
-- anything there. Everyone starts as 'member'; admins promote people.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----- Profiles: only admins change roles/teams --------------------------------
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Trusted server-side callers (migrations, SQL editor, Edge Functions) skip the checks.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if (new.role is distinct from old.role or new.team is distinct from old.team)
     and not public.is_admin() then
    raise exception 'Only admins can change roles and teams.' using errcode = '42501';
  end if;

  if old.role = 'admin' and new.role <> 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'The club must always have at least one admin.' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ----- Tasks: rules ----------------------------------------------------------
-- Triggers on the same table and event fire in alphabetical order by name,
-- so the names below are numbered to make the order explicit.

-- 10: Members (owner/backup) may only change stage + blocked fields.
--     Leads of the track and admins may change anything.
create or replace function public.guard_task_update()
returns trigger language plpgsql set search_path = '' as $$
declare
  member_editable constant text[] :=
    array['stage', 'is_blocked', 'blocked_reason', 'blocked_by', 'blocked_at', 'updated_at'];
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if public.is_admin()
     or (public.is_lead_of(old.track_id) and public.is_lead_of(new.track_id)) then
    return new;
  end if;

  -- Compare every column except the member-editable ones. New columns added
  -- later are protected automatically.
  if (to_jsonb(new) - member_editable) is distinct from (to_jsonb(old) - member_editable) then
    raise exception 'Only a lead of this track or an admin can edit task details. You can still change the stage, mark it blocked or unblocked, and add proof.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger tasks_10_guard_update
  before update on public.tasks
  for each row execute function public.guard_task_update();

-- 20: Keep blocked_* fields consistent with is_blocked.
create or replace function public.sync_blocked_fields()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_blocked then
    new.blocked_reason := trim(new.blocked_reason);
    if tg_op = 'INSERT' or not old.is_blocked then
      new.blocked_by := coalesce(new.blocked_by, auth.uid());
      new.blocked_at := now();
    end if;
  else
    new.blocked_reason := null;
    new.blocked_by     := null;
    new.blocked_at     := null;
  end if;
  return new;
end;
$$;

create trigger tasks_20_sync_blocked
  before insert or update on public.tasks
  for each row execute function public.sync_blocked_fields();

-- 30: Car part only makes sense on Build tasks.
create or replace function public.check_car_part()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.car_part is null or trim(new.car_part) = '' then
    new.car_part := null;
  elsif (select slug from public.tracks where id = new.track_id) is distinct from 'build' then
    raise exception 'Car part can only be set on Build tasks.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tasks_30_check_car_part
  before insert or update of car_part, track_id on public.tasks
  for each row execute function public.check_car_part();

-- 40: THE DONE RULE. A task cannot enter 'done' without at least one proof.
--     SECURITY DEFINER so it always sees every proof, whatever RLS says.
create or replace function public.enforce_done_requires_proof()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stage = 'done'
     and (tg_op = 'INSERT' or old.stage is distinct from 'done')
     and not exists (select 1 from public.task_proof where task_id = new.id) then
    raise exception 'A task needs at least one proof (photo, file or link) before it can be marked Done.'
      using errcode = '23514',
            hint    = 'Add proof on the task page, then move it to Done.';
  end if;
  return new;
end;
$$;

create trigger tasks_40_done_requires_proof
  before insert or update of stage on public.tasks
  for each row execute function public.enforce_done_requires_proof();

-- The other half of the Done rule: you can't delete the last proof of a Done task.
create or replace function public.protect_last_proof()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_stage public.task_stage;
begin
  select stage into v_stage from public.tasks where id = old.task_id;
  -- If the task itself is being deleted (cascade), it is already gone: allow.
  if found and v_stage = 'done' and not exists (
       select 1 from public.task_proof where task_id = old.task_id and id <> old.id) then
    raise exception 'This is the only proof on a Done task. Add another proof first, or move the task out of Done.'
      using errcode = '23514';
  end if;
  return old;
end;
$$;

create trigger task_proof_protect_last
  before delete on public.task_proof
  for each row execute function public.protect_last_proof();

-- ----- Task links: store each pair once ----------------------------------------
create or replace function public.normalize_task_link()
returns trigger language plpgsql set search_path = '' as $$
declare
  tmp uuid;
begin
  if new.task_a = new.task_b then
    raise exception 'A task cannot be linked to itself.' using errcode = '23514';
  end if;
  if new.task_a > new.task_b then
    tmp := new.task_a;
    new.task_a := new.task_b;
    new.task_b := tmp;
  end if;
  return new;
end;
$$;

create trigger task_links_normalize
  before insert or update on public.task_links
  for each row execute function public.normalize_task_link();

-- ----- Activity log -----------------------------------------------------------
create or replace function public.log_task_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_events (task_id, actor_id, kind, to_stage)
    values (new.id, auth.uid(), 'created', new.stage);
    return null;
  end if;

  if new.stage is distinct from old.stage then
    insert into public.task_events (task_id, actor_id, kind, from_stage, to_stage)
    values (new.id, auth.uid(), 'stage_changed', old.stage, new.stage);
  end if;

  if new.is_blocked and not old.is_blocked then
    insert into public.task_events (task_id, actor_id, kind, note)
    values (new.id, auth.uid(), 'blocked', new.blocked_reason);
  elsif old.is_blocked and not new.is_blocked then
    insert into public.task_events (task_id, actor_id, kind, note)
    values (new.id, auth.uid(), 'unblocked', old.blocked_reason);
  end if;

  if new.owner_id is distinct from old.owner_id or new.backup_id is distinct from old.backup_id then
    insert into public.task_events (task_id, actor_id, kind)
    values (new.id, auth.uid(), 'reassigned');
  end if;

  return null;
end;
$$;

create trigger tasks_log_event
  after insert or update on public.tasks
  for each row execute function public.log_task_event();

create or replace function public.log_proof_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_events (task_id, actor_id, kind, note)
    values (new.task_id, auth.uid(), 'proof_added',
            coalesce(nullif(new.caption, ''), new.url, new.storage_path));
  elsif exists (select 1 from public.tasks where id = old.task_id) then
    insert into public.task_events (task_id, actor_id, kind, note)
    values (old.task_id, auth.uid(), 'proof_removed',
            coalesce(nullif(old.caption, ''), old.url, old.storage_path));
  end if;
  return null;
end;
$$;

create trigger task_proof_log_event
  after insert or delete on public.task_proof
  for each row execute function public.log_proof_event();

-- ----- RPC: any member can flag any task as blocked ------------------------------
-- RLS only lets owner/backup/leads/admins update a task, so "anyone can block"
-- goes through this one narrow function instead of opening up UPDATE.
-- Called from the app as: supabase.rpc('block_task', { p_task_id, p_reason })
create or replace function public.block_task(p_task_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_already_blocked boolean;
begin
  if auth.uid() is null then
    raise exception 'You must be logged in.' using errcode = '42501';
  end if;
  if p_reason is null or trim(p_reason) = '' then
    raise exception 'Please give a one-line reason for the block.' using errcode = '23514';
  end if;

  select is_blocked into v_already_blocked from public.tasks where id = p_task_id;
  if not found then
    raise exception 'Task not found.' using errcode = 'P0002';
  end if;
  if v_already_blocked and not public.can_edit_task(p_task_id) then
    raise exception 'This task is already blocked. Ask its owner or lead to update the reason.'
      using errcode = '42501';
  end if;

  update public.tasks
     set is_blocked = true, blocked_reason = trim(p_reason),
         blocked_by = auth.uid(), blocked_at = now()
   where id = p_task_id;
end;
$$;

revoke execute on function public.block_task(uuid, text) from public, anon;
grant  execute on function public.block_task(uuid, text) to authenticated;
