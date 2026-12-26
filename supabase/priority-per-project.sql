-- Chỉ dành cho database đã chạy options-per-project.sql. Chạy MỘT LẦN.
-- Database mới chỉ cần schema.sql, trong đó đã có sẵn phần này.
-- 1. Ưu tiên cũng đi theo project: danh sách dùng chung được chép cho từng project đang có.
-- 2. Xóa nền tảng, loại, ưu tiên đang có bug dùng: bug giữ nguyên, ô đó thành trống.
-- 3. Mọi thành viên đã duyệt xóa được bug và ảnh, trước đây chỉ admin.

begin;

alter table public.options drop constraint options_scope;
alter table public.tickets
  drop constraint tickets_platform_fkey,
  drop constraint tickets_type_fkey,
  drop constraint tickets_priority_fkey;

insert into public.options (category, name, color, sort, project_id)
select 'priority', o.name, o.color, o.sort, p.id
from public.options o cross join public.options p
where o.category = 'priority' and o.project_id is null and p.category = 'project';

update public.tickets t set priority = n.id
from public.options o, public.options n
where o.id = t.priority and o.project_id is null
  and n.category = 'priority' and n.project_id = t.project and lower(trim(n.name)) = lower(trim(o.name));

delete from public.options where category = 'priority' and project_id is null;

alter table public.options
  add constraint options_scope check ((category <> 'project') = (project_id is not null));
alter table public.tickets
  add constraint tickets_platform_fkey foreign key (platform, project) references public.options (id, project_id) on delete set null (platform),
  add constraint tickets_type_fkey foreign key (type, project) references public.options (id, project_id) on delete set null (type),
  add constraint tickets_priority_fkey foreign key (priority, project) references public.options (id, project_id) on delete set null (priority);

drop policy "Admin xóa" on public.tickets;
create policy "Thành viên xóa" on public.tickets for delete to authenticated using ((select public.is_member()));
drop policy "Admin xóa ảnh" on storage.objects;
create policy "Thành viên xóa ảnh" on storage.objects for delete to authenticated
  using (bucket_id = 'screenshots' and (select public.is_member()));

commit;
