-- Bug tracker: chạy MỘT LẦN trong Supabase > SQL Editor, trên project mới.
-- Các bước trước và sau file này nằm trong README.md.

create extension if not exists pg_net;  -- để database gửi được mail báo có người chờ duyệt

-- ---------- Bảng ----------

-- Ai đăng ký và xác nhận email xong sẽ có một dòng 'pending' ở đây.
-- Chỉ người 'approved' mới đọc/ghi được dữ liệu. Có tài khoản thôi là chưa đủ.
create table public.members (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Các lựa chọn trong ô Project, Nền tảng, Loại, Ưu tiên. Sửa được ngay trên trang.
-- Nền tảng, loại, ưu tiên thuộc về một project (project_id), xóa project thì mất theo.
create table public.options (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('project', 'platform', 'type', 'priority')),
  name text not null check (length(trim(name)) between 1 and 60),
  color text not null default 'gray',
  sort int not null default 0,
  project_id uuid references public.options (id) on delete cascade,
  constraint options_scope check ((category <> 'project') = (project_id is not null)),
  constraint options_id_project unique (id, project_id)
);
create unique index options_name on public.options (category, project_id, lower(trim(name))) nulls not distinct;

insert into public.options (category, name, color, sort) values
  ('project', 'mar-orc', 'gray', 1);
insert into public.options (category, name, color, sort, project_id)
select v.*, p.id from public.options p, (values
  ('platform', 'Facebook', 'blue', 1), ('platform', 'Instagram', 'pink', 2), ('platform', 'Threads', 'purple', 3),
  ('platform', 'X', 'black', 4), ('platform', 'TikTok', 'teal', 5),
  ('type', 'UI/UX', 'gray', 1), ('type', 'Luồng tính năng', 'gray', 2), ('type', 'Yêu cầu thay đổi', 'gray', 3),
  ('priority', 'Khẩn cấp', 'red', 1), ('priority', 'Cao', 'orange', 2), ('priority', 'Trung bình', 'green', 3), ('priority', 'Thấp', 'gray', 4)
) v where p.category = 'project';

create table public.tickets (
  id bigint generated always as identity primary key,
  -- Không có "on delete": project còn bug thì không xóa được, phải xóa bug trước.
  project uuid not null references public.options (id),
  platform uuid,
  type uuid,
  priority uuid,
  description text not null check (length(trim(description)) between 1 and 10000),
  status text not null default 'chua-fix' check (status in ('chua-fix', 'dang-fix', 'da-fix')),
  assignee uuid references public.members (id) on delete set null,
  reporter uuid default auth.uid() references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Có thể bỏ trống, nhưng nếu chọn thì phải thuộc đúng project của bug. Lựa chọn bị xóa thì ô đó thành trống.
  constraint tickets_platform_fkey foreign key (platform, project) references public.options (id, project_id) on delete set null (platform),
  constraint tickets_type_fkey foreign key (type, project) references public.options (id, project_id) on delete set null (type),
  constraint tickets_priority_fkey foreign key (priority, project) references public.options (id, project_id) on delete set null (priority)
);

create table public.ticket_images (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.tickets (id) on delete cascade,
  path text not null,
  created_at timestamptz not null default now()
);
create index on public.ticket_images (ticket_id);

-- kind = 'comment': người viết. kind = 'event': database tự ghi khi đổi trạng thái / người fix.
create table public.comments (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.tickets (id) on delete cascade,
  author uuid default auth.uid() references public.members (id) on delete set null,
  kind text not null default 'comment' check (kind in ('comment', 'event')),
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index on public.comments (ticket_id);

-- ---------- Tự ghi lịch sử ----------

create function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where id = auth.uid() and status = 'approved') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where id = auth.uid() and status = 'approved' and is_admin) $$;

create function public.ticket_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  names constant jsonb := '{"chua-fix": "Chưa fix", "dang-fix": "Đang fix", "da-fix": "Đã fix"}';
begin
  if new.assignee is distinct from old.assignee then
    insert into public.comments (ticket_id, author, kind, body)
    values (new.id, auth.uid(), 'event', case
      when new.assignee is null then 'Bỏ người fix'
      when new.assignee = auth.uid() then 'Nhận fix bug này'
      else 'Giao cho ' || (select name from public.members where id = new.assignee)
    end);
  end if;
  if new.status is distinct from old.status then
    insert into public.comments (ticket_id, author, kind, body)
    values (new.id, auth.uid(), 'event',
      'Chuyển trạng thái: ' || (names ->> old.status) || ' → ' || (names ->> new.status));
  end if;
  return null;
end $$;

create trigger ticket_changed after update of status, assignee on public.tickets
  for each row execute function public.ticket_changed();

create function public.touch_ticket() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

create trigger touch_ticket before update on public.tickets
  for each row execute function public.touch_ticket();

create function public.comment_added() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.tickets set updated_at = now() where id = new.ticket_id;
  return null;
end $$;

create trigger comment_added after insert on public.comments
  for each row when (new.kind = 'comment') execute function public.comment_added();

-- ---------- Đăng ký và duyệt tài khoản ----------

-- Chạy khi một email được xác nhận: tạo yêu cầu chờ duyệt rồi gửi mail cho admin.
-- Mail chỉ có tên và email. Mật khẩu được Supabase mã hóa, không ai đọc được, kể cả admin.
create function public.email_confirmed() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  display_name text := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)), 60);
  api_key text;
  site text;
  admins jsonb;
begin
  insert into public.members (id, name, email) values (new.id, display_name, new.email)
  on conflict (id) do nothing;
  if not found then return null; end if;

  begin
    select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key';
    select decrypted_secret into site from vault.decrypted_secrets where name = 'site_url';
    select jsonb_agg(email) into admins from public.members where is_admin and status = 'approved';
    if api_key is not null and admins is not null then
      perform net.http_post(
        url := 'https://api.resend.com/emails',
        headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
        body := jsonb_build_object(
          'from', 'Bug tracker <onboarding@resend.dev>',
          'to', admins,
          'subject', 'Bug tracker: có tài khoản mới chờ duyệt',
          'text', format(E'Tên: %s\nEmail: %s\n\nDuyệt hoặc từ chối tại: %s/members', display_name, new.email, rtrim(coalesce(site, ''), '/'))
        )
      );
    end if;
  exception when others then
    -- Gửi mail lỗi thì vẫn cho đăng ký: admin vẫn thấy yêu cầu trên trang.
    raise warning 'Không gửi được mail báo duyệt: %', sqlerrm;
  end;
  return null;
end $$;

create trigger email_confirmed after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.email_confirmed();

-- ---------- Phân quyền ----------

alter table public.members enable row level security;
alter table public.options enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_images enable row level security;
alter table public.comments enable row level security;

revoke all on public.members, public.options, public.tickets, public.ticket_images, public.comments from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.members, public.options, public.tickets, public.ticket_images, public.comments to authenticated;
grant update (status) on public.members to authenticated;
grant insert (id, category, name, color, sort, project_id), update (name, color, sort), delete on public.options to authenticated;
grant insert (project, platform, type, priority, description, assignee) on public.tickets to authenticated;
grant update (project, platform, type, priority, description, status, assignee) on public.tickets to authenticated;
grant delete on public.tickets to authenticated;
grant insert (ticket_id, path) on public.ticket_images to authenticated;
grant insert (ticket_id, body) on public.comments to authenticated;

revoke execute on function public.is_member(), public.is_admin(), public.email_confirmed(), public.ticket_changed(), public.comment_added() from public, anon, authenticated;
grant execute on function public.is_member(), public.is_admin() to authenticated;

-- Người đang chờ duyệt chỉ thấy đúng dòng của mình.
create policy "Xem thành viên" on public.members for select to authenticated
  using (id = (select auth.uid()) or (select public.is_member()));
-- Admin duyệt người khác, không tự khóa mình.
create policy "Admin duyệt" on public.members for update to authenticated
  using ((select public.is_admin()) and id <> (select auth.uid()))
  with check ((select public.is_admin()));
create policy "Thành viên dùng" on public.options for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
create policy "Thành viên xem" on public.tickets for select to authenticated using ((select public.is_member()));
create policy "Thành viên tạo" on public.tickets for insert to authenticated with check ((select public.is_member()));
create policy "Thành viên sửa" on public.tickets for update to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));
-- Xóa bug kéo theo bình luận và danh sách ảnh của nó.
create policy "Thành viên xóa" on public.tickets for delete to authenticated using ((select public.is_member()));
create policy "Thành viên xem" on public.ticket_images for select to authenticated using ((select public.is_member()));
create policy "Thành viên thêm" on public.ticket_images for insert to authenticated with check ((select public.is_member()));
create policy "Thành viên xem" on public.comments for select to authenticated using ((select public.is_member()));
create policy "Thành viên viết" on public.comments for insert to authenticated with check ((select public.is_member()));

-- ---------- Ảnh chụp (kho riêng tư) ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenshots', 'screenshots', false, 5242880, array['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

create policy "Thành viên xem ảnh" on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and (select public.is_member()));
create policy "Thành viên tải ảnh" on storage.objects for insert to authenticated
  with check (bucket_id = 'screenshots' and (select public.is_member()));
create policy "Thành viên xóa ảnh" on storage.objects for delete to authenticated
  using (bucket_id = 'screenshots' and (select public.is_member()));

-- ---------- Real-time ----------

alter publication supabase_realtime add table public.members, public.options, public.tickets, public.ticket_images, public.comments;
