-- =============================================================================
-- EVWall Storage: private bucket for proof photos/files.
-- Files are stored at  task-proof/<task_id>/<random-name>.<ext>
-- so the folder name tells the policies which task a file belongs to.
-- Private bucket = files are only reachable through short-lived signed URLs.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'task-proof', 'task-proof', false,
  10 * 1024 * 1024,  -- 10 MB per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'application/pdf']
)
on conflict (id) do nothing;

-- Returns the task id from "<task_id>/file.jpg", or null if the folder isn't a uuid.
create or replace function public.task_id_from_path(p_path text)
returns uuid language plpgsql immutable set search_path = '' as $$
begin
  return split_part(p_path, '/', 1)::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create policy "task-proof: logged-in users view"
  on storage.objects for select to authenticated
  using (bucket_id = 'task-proof');

create policy "task-proof: task editors upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'task-proof'
              and public.can_edit_task(public.task_id_from_path(name)));

create policy "task-proof: task editors delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'task-proof'
         and public.can_edit_task(public.task_id_from_path(name)));
