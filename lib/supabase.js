import { createClient } from "@supabase/supabase-js";

const BUCKET = "screenshots";

const MESSAGES = {
  23505: "Tên này đã có rồi.",
  23503: "Không lưu được: project này còn bug, hoặc lựa chọn vừa bị người khác xóa. Hãy thử lại.",
};
const AUTH_MESSAGES = {
  invalid_credentials: "Sai email hoặc mật khẩu.",
  email_not_confirmed: "Email chưa được xác nhận. Hãy bấm link trong mail đã gửi cho bạn.",
  weak_password: "Mật khẩu quá yếu. Hãy dùng mật khẩu dài hơn.",
  email_address_invalid: "Email không hợp lệ.",
  over_email_send_rate_limit: "Đã gửi quá nhiều mail. Hãy thử lại sau ít phút.",
  over_request_rate_limit: "Bạn thử quá nhiều lần. Hãy đợi ít phút.",
};

export function supabaseBackend(url, key) {
  const db = createClient(url, key);

  const ok = ({ data, error }) => {
    if (error) throw new Error(MESSAGES[error.code] || error.message);
    return data;
  };

  async function upload(files) {
    const paths = [];
    for (const file of files) {
      const path = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      ok(await db.storage.from(BUCKET).upload(path, file, { contentType: file.type }));
      paths.push(path);
    }
    return paths;
  }

  async function attach(ticketId, paths) {
    if (!paths.length) return;
    ok(await db.from("ticket_images").insert(paths.map((path) => ({ ticket_id: ticketId, path }))));
  }

  return {
    // Gọi cb(userId | null) ngay khi biết phiên hiện tại và mỗi lần đăng nhập / đăng xuất.
    onUser(cb) {
      const { data } = db.auth.onAuthStateChange((_event, session) => cb(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw new Error(AUTH_MESSAGES[error.code] || `Không đăng nhập được: ${error.message}`);
    },
    // Tài khoản mới ở trạng thái chờ duyệt. Supabase gửi mail xác nhận tới đúng địa chỉ này.
    async signUp({ name, email, password }) {
      const { error } = await db.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: window.location.origin },
      });
      if (error) throw new Error(AUTH_MESSAGES[error.code] || `Không tạo được tài khoản: ${error.message}`);
    },
    async signOut() {
      await db.auth.signOut({ scope: "local" });
    },

    async load() {
      const [members, options, tickets] = await Promise.all([
        db.from("members").select("*").order("created_at").then(ok),
        db.from("options").select("*").order("sort").order("name").then(ok),
        db
          .from("tickets")
          .select("*, comments(count), ticket_images(count)")
          .eq("comments.kind", "comment")
          .order("updated_at", { ascending: false })
          .then(ok),
      ]);
      return {
        members,
        options,
        tickets: tickets.map(({ comments, ticket_images, ...t }) => ({
          ...t,
          commentCount: comments[0]?.count ?? 0,
          imageCount: ticket_images[0]?.count ?? 0,
        })),
      };
    },

    async detail(id) {
      const [history, rows] = await Promise.all([
        db.from("comments").select("*").eq("ticket_id", id).order("id").then(ok),
        db.from("ticket_images").select("id, path").eq("ticket_id", id).order("id").then(ok),
      ]);
      if (!rows.length) return { history, images: [] };
      const signed = ok(await db.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.path), 86400));
      return { history, images: rows.map((r, i) => ({ id: r.id, url: signed[i].signedUrl })) };
    },

    async create(fields, files) {
      // Tải ảnh trước: nếu ảnh lỗi thì chưa có bug nào được tạo, bấm lại không bị trùng.
      const paths = await upload(files);
      const { id } = ok(await db.from("tickets").insert(fields).select("id").single());
      try {
        await attach(id, paths);
      } catch {
        return { id, warning: "Bug đã tạo nhưng chưa gắn được ảnh. Hãy thêm ảnh lại ở trang này." };
      }
      return { id };
    },

    // onlyIfFree: chỉ sửa khi chưa ai nhận, để hai người bấm cùng lúc không đè nhau.
    async update(id, patch, { onlyIfFree = false } = {}) {
      let q = db.from("tickets").update(patch).eq("id", id);
      if (onlyIfFree) q = q.is("assignee", null);
      if (!ok(await q.select("id")).length) throw new Error("Người khác vừa nhận bug này trước bạn.");
    },

    // Bình luận và danh sách ảnh bị xóa theo bug.
    async deleteTickets(ids) {
      const images = ok(await db.from("ticket_images").select("path").in("ticket_id", ids));
      if (!ok(await db.from("tickets").delete().in("id", ids).select("id")).length) {
        throw new Error("Không xóa được. Bug có thể vừa bị xóa, hoặc tài khoản này không còn quyền.");
      }
      // Bug đã mất rồi. File ảnh xóa lỗi thì chỉ tốn chỗ trong kho, không ai thấy nữa.
      if (images.length) await db.storage.from(BUCKET).remove(images.map((i) => i.path));
    },

    async setMemberStatus(id, status) {
      if (!ok(await db.from("members").update({ status }).eq("id", id).select("id")).length) {
        throw new Error("Chỉ admin mới duyệt được tài khoản.");
      }
    },
    async addOption(option) {
      ok(await db.from("options").insert(option));
    },
    // Gửi cả project lẫn các lựa chọn của nó trong một lệnh: lỗi thì không có gì được tạo dở dang.
    async addProject({ name, color, sort, platforms, types, priorities }) {
      const id = crypto.randomUUID();
      const children = (category, list) =>
        list.map((o, i) => ({ id: crypto.randomUUID(), category, name: o.name, color: o.color, sort: i + 1, project_id: id }));
      ok(await db.from("options").insert([
        { id, category: "project", name, color, sort, project_id: null },
        ...children("platform", platforms),
        ...children("type", types),
        ...children("priority", priorities),
      ]));
    },
    async updateOption(id, patch) {
      ok(await db.from("options").update(patch).eq("id", id));
    },
    async deleteOption(id) {
      ok(await db.from("options").delete().eq("id", id));
    },

    async comment(id, body) {
      ok(await db.from("comments").insert({ ticket_id: id, body }));
    },
    async addImages(id, files) {
      await attach(id, await upload(files));
    },

    // onChange: có người thay đổi dữ liệu. onLive(true/false): còn kết nối hay không.
    subscribe(onChange, onLive) {
      const channel = db.channel("bug-tracker");
      for (const table of ["members", "options", "tickets", "comments", "ticket_images"]) {
        channel.on("postgres_changes", { event: "*", schema: "public", table }, onChange);
      }
      channel.subscribe((status) => {
        onLive(status === "SUBSCRIBED");
        // Nối lại sau khi rớt mạng: tải lại để không sót thay đổi trong lúc mất kết nối.
        if (status === "SUBSCRIBED") onChange();
      });
      return () => db.removeChannel(channel);
    },
  };
}
