-- Chạy MỘT LẦN, sau khi bạn đã tạo tài khoản trên trang và xác nhận email.
-- File này biến tài khoản của bạn thành admin: người duyệt tài khoản và nhận mail báo.

update public.members set status = 'approved', is_admin = true
where lower(email) = lower('dangduyz933@gmail.com');

-- Phải hiện đúng một dòng có email của bạn. Không có dòng nào nghĩa là email chưa được xác nhận.
select name, email, status from public.members where is_admin;
