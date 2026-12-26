# Bug tracker – Media tool

Trang để hai người cùng báo bug, nhận bug và theo dõi tiến độ fix, cập nhật trực tiếp cho nhau.

- Mỗi người tự tạo tài khoản (email, tên, mật khẩu), xác nhận email, rồi chờ admin duyệt.
- Mỗi bug có project, nền tảng, loại, ưu tiên, mô tả và ảnh đính kèm. Chỉ project và mô tả là bắt buộc.
- Mỗi project có danh sách nền tảng, loại và ưu tiên riêng, nhập luôn khi tạo project hoặc bỏ trống. Chọn project trên bảng thì chỉ hiện bug của project đó.
- Nút bánh răng cạnh mỗi hạng mục để thêm, sửa, xóa, đổi màu và sắp xếp lựa chọn.
- Mọi thành viên đã duyệt đều xóa được bug: nút **Xóa bug** trên bảng, chọn từng bug hoặc cả cột, hoặc nút xóa trong trang của bug. Xóa project thì bug bên trong mất theo. Xóa rồi không khôi phục được.
- 3 trạng thái: **Chưa fix → Đang fix → Đã fix**. Lịch sử đổi trạng thái và người fix được ghi tự động.

Trang là web tĩnh (Next.js). Tài khoản, dữ liệu, ảnh và real-time do [Supabase](https://supabase.com) lo.

## Chạy thử trên máy

```bash
npm install
```

```bash
npm run dev
```

Mở http://localhost:3000. Trang cần Supabase mới dùng được: làm bước 1 bên dưới, rồi điền URL và khóa publishable vào `.env.local` và chạy lại `npm run dev`.

## Đưa lên mạng (miễn phí)

Cần 4 tài khoản, đều có gói miễn phí: **Supabase** (dữ liệu), **Cloudflare** (chạy trang), **Resend** (mail báo cho admin) và một **Gmail** (gửi mail xác nhận cho người đăng ký).

### 1. Tạo database
1. Tạo project mới ở https://supabase.com.
2. Mở **SQL Editor**, dán toàn bộ `supabase/schema.sql` rồi bấm **Run**.
3. Trong **Authentication → Sign In / Providers**, giữ bật **Allow new users to sign up** và **Confirm email**.

### 2. Cho Supabase gửi mail xác nhận qua Gmail
Không có bước này, Supabase chỉ gửi mail được cho thành viên trong tổ chức Supabase của bạn, partner sẽ không nhận được.
1. Bật xác minh 2 bước cho Gmail, rồi tạo **App password** ở https://myaccount.google.com/apppasswords.
2. Trong Supabase, mở phần **SMTP** của **Authentication → Emails**, bật **Custom SMTP** và điền: host `smtp.gmail.com`, port `465`, username là địa chỉ Gmail, password là App password, sender là chính địa chỉ Gmail đó.

### 3. Deploy lên Cloudflare Pages
1. Ở https://dash.cloudflare.com, vào **Workers & Pages**, tạo project **Pages** và nối với repo GitHub này.
2. Build command: `npm run build`. Output directory: `out`.
3. Địa chỉ và khóa Supabase nằm sẵn trong `.env.production`. Đổi sang project Supabase khác thì sửa 2 dòng trong file đó: Project URL và khóa **publishable**. **Không bao giờ** dùng `secret` / `service_role`.
4. Deploy. Từ đó mỗi lần push lên `main`, trang tự cập nhật.
5. Trong Supabase, vào **Authentication → URL Configuration**, đặt **Site URL** là link trang vừa có và thêm `http://localhost:3000` vào **Redirect URLs**.

### 4. Tạo tài khoản admin
1. Mở trang, tạo tài khoản bằng email của bạn và bấm link xác nhận trong mail.
2. Chạy `supabase/admin.sql` trong SQL Editor. Trang tự mở khóa cho bạn.

### 5. Bật mail báo có người chờ duyệt
1. Đăng ký https://resend.com bằng **đúng email admin**. Khi chưa có tên miền riêng, Resend chỉ gửi được tới email của chính tài khoản đó.
2. Tạo API key, điền vào nội dung `supabase/mail.sql` **ngay trong SQL Editor** rồi chạy. Không lưu khóa vào file.

Mail báo gồm tên, email và link tới trang **Thành viên**. Mật khẩu không bao giờ được gửi đi. Kể cả khi mail lỗi, yêu cầu vẫn hiện ở nút **Thành viên** trên trang.

### 6. Mời partner
Gửi link trang. Partner tạo tài khoản, xác nhận email, bạn bấm **Duyệt**.

### Dùng Supabase khi chạy trên máy
Chép 2 dòng trong `.env.production` sang `.env.local` rồi chạy lại `npm run dev`.

## Lưu ý về gói miễn phí
- Supabase tạm dừng project sau khoảng 1 tuần không ai dùng. Dữ liệu còn nguyên, vào dashboard bấm khôi phục.
- Giới hạn khoảng 500 MB dữ liệu và 1 GB ảnh. Không có sao lưu tự động.
- Quên mật khẩu: trang chưa có nút tự đặt lại.
