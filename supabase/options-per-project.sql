-- Chỉ dành cho database tạo TRƯỚC khi nền tảng và loại được lưu theo project. Chạy MỘT LẦN.
-- Database mới chỉ cần schema.sql, trong đó đã có sẵn phần này.
-- Mọi nền tảng và loại đang có được gán cho project mar-orc.

begin;

alter table public.options add column project_id uuid references public.options (id) on delete cascade;
update public.options set project_id = (select id from public.options where category = 'project' and name = 'mar-orc')
where category in ('platform', 'type');
alter table public.options
  add constraint options_scope check ((category in ('platform', 'type')) = (project_id is not null)),
  add constraint options_id_project unique (id, project_id);

drop index public.options_name;
create unique index options_name on public.options (category, project_id, lower(trim(name))) nulls not distinct;

alter table public.tickets
  alter column platform drop not null,
  alter column type drop not null,
  alter column priority drop not null,
  drop constraint tickets_platform_fkey,
  drop constraint tickets_type_fkey,
  add constraint tickets_platform_fkey foreign key (platform, project) references public.options (id, project_id),
  add constraint tickets_type_fkey foreign key (type, project) references public.options (id, project_id);

grant insert (id, project_id) on public.options to authenticated;

commit;
