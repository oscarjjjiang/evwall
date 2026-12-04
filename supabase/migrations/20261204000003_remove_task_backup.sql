-- =============================================================================
-- Tasks have a single owner: remove the "backup" person.
-- Policies and functions that mentioned backup_id are recreated without it.
-- =============================================================================

drop policy "tasks: owner, backup, track lead or admin update" on public.tasks;

alter table public.tasks drop column backup_id;   -- also drops its check + index

create policy "tasks: owner, track lead or admin update"
  on public.tasks for update to authenticated
  using      (public.is_admin() or public.is_lead_of(track_id) or owner_id = (select auth.uid()))
  with check (public.is_admin() or public.is_lead_of(track_id) or owner_id = (select auth.uid()));

-- can_manage_task, or the owner: may move stage, unblock, add proof.
create or replace function public.can_edit_task(p_task_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_manage_task(p_task_id) or exists (
    select 1 from public.tasks t where t.id = p_task_id and t.owner_id = auth.uid()
  );
$$;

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

  if new.owner_id is distinct from old.owner_id then
    insert into public.task_events (task_id, actor_id, kind)
    values (new.id, auth.uid(), 'reassigned');
  end if;

  return null;
end;
$$;
