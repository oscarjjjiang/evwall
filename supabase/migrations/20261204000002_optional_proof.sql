-- =============================================================================
-- Proof is optional by default. Leads can switch on "Require proof before
-- Done" per task; when it's on, the database still enforces it.
-- =============================================================================

alter table public.tasks add column proof_required boolean not null default false;

create or replace function public.enforce_done_requires_proof()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stage = 'done'
     and new.proof_required
     and (tg_op = 'INSERT' or old.stage is distinct from 'done' or not old.proof_required)
     and not exists (select 1 from public.task_proof where task_id = new.id) then
    raise exception 'This task needs at least one proof (photo, file or link) before it can be marked Done.'
      using errcode = '23514',
            hint    = 'Add proof on the task page, then move it to Done.';
  end if;
  return new;
end;
$$;

-- Re-check when a lead switches the requirement on, too.
drop trigger tasks_40_done_requires_proof on public.tasks;
create trigger tasks_40_done_requires_proof
  before insert or update of stage, proof_required on public.tasks
  for each row execute function public.enforce_done_requires_proof();

create or replace function public.protect_last_proof()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_stage    public.task_stage;
  v_required boolean;
begin
  select stage, proof_required into v_stage, v_required from public.tasks where id = old.task_id;
  if found and v_required and v_stage = 'done' and not exists (
       select 1 from public.task_proof where task_id = old.task_id and id <> old.id) then
    raise exception 'This is the only proof on a Done task that requires proof. Add another proof first, or move the task out of Done.'
      using errcode = '23514';
  end if;
  return old;
end;
$$;
