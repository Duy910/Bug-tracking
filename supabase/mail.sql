-- Chạy MỘT LẦN trong SQL Editor để bật mail báo có tài khoản chờ duyệt.
-- Điền 2 giá trị ngay trong SQL Editor. KHÔNG lưu khóa thật vào file này hay commit lên GitHub.

select vault.create_secret('DÁN_RESEND_API_KEY_VÀO_ĐÂY', 'resend_api_key');
select vault.create_secret('https://TÊN-TRANG-CỦA-BẠN.pages.dev', 'site_url');

-- Mail không đến? Xem Resend trả lời gì:
-- select status_code, content, created from net._http_response order by created desc limit 5;
