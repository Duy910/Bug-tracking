import { STATUSES, byId } from "./config";

// Chế độ demo: dữ liệu nằm trong localStorage của trình duyệt này.
// Mở 2 tab với 2 người khác nhau để thấy cập nhật real-time.

const KEY = "bt-demo-2";
const USER_KEY = "bt-demo-user";

function seed() {
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const ticket = (id, platform, priority, status, assignee, reporter, hours, description) => ({
    id, project: "mar-orc", platform, type: "ui-ux", priority, status, assignee, reporter, description,
    created_at: ago(hours + 5), updated_at: ago(hours),
  });
  const options = (category, list) =>
    list.map(([id, name, color], i) => ({ id, category, name, color, sort: i + 1 }));
  return {
    next: 100,
    members: [
      { id: "duy", name: "Duy", email: "duy@example.com", status: "approved", is_admin: true, created_at: ago(99) },
      { id: "partner", name: "Partner", email: "partner@example.com", status: "approved", is_admin: false, created_at: ago(98) },
    ],
    options: [
      ...options("project", [["mar-orc", "mar-orc", "gray"]]),
      ...options("platform", [["facebook", "Facebook", "blue"], ["instagram", "Instagram", "pink"], ["threads", "Threads", "purple"], ["x", "X", "black"], ["tiktok", "TikTok", "teal"]]),
      ...options("type", [["ui-ux", "UI/UX", "gray"], ["luong", "Luồng tính năng", "gray"], ["yeu-cau", "Yêu cầu thay đổi", "gray"]]),
      ...options("priority", [["khan-cap", "Khẩn cấp", "red"], ["cao", "Cao", "orange"], ["trung-binh", "Trung bình", "green"], ["thap", "Thấp", "gray"]]),
    ],
    tickets: [
      ticket(1, "x", "cao", "chua-fix", null, "duy", 2, "[Mẫu] Nút “Lên lịch” bị che một nửa khi cửa sổ hẹp\n\n1. Mở trang soạn bài X\n2. Thu nhỏ cửa sổ còn khoảng 1200px\n3. Nhìn góc phải thanh công cụ"),
      ticket(2, "facebook", "khan-cap", "chua-fix", null, "partner", 1, "[Mẫu] Chọn 2 Page nhưng bài chỉ đăng lên Page đầu tiên"),
      ticket(3, "tiktok", "trung-binh", "dang-fix", "partner", "duy", 4, "[Mẫu] Ảnh bìa video bị kéo méo trong khung xem trước"),
      ticket(4, "threads", "thap", "dang-fix", "duy", "partner", 7, "[Mẫu] Bộ đếm ký tự không trừ khi xóa emoji"),
      ticket(5, "instagram", "cao", "da-fix", "duy", "partner", 20, "[Mẫu] Ảnh 4:5 bị cắt thành ảnh vuông"),
    ],
    images: [],
    comments: [
      { id: 1, ticket_id: 3, author: "partner", kind: "event", body: "Nhận fix bug này", created_at: ago(5) },
      { id: 2, ticket_id: 3, author: "partner", kind: "comment", body: "Do object-fit của khung 9:16, đang sửa.", created_at: ago(4) },
    ],
  };
}

function checkName(d, { id, category, name }) {
  const same = (o) => o.category === category && o.id !== id && o.name.trim().toLowerCase() === name.trim().toLowerCase();
  if (d.options.some(same)) throw new Error("Tên này đã có rồi.");
}

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(`Không đọc được ảnh “${file.name}”.`));
    r.readAsDataURL(file);
  });

export function demoBackend() {
  const listeners = new Set();
  const userListeners = new Set();
  const me = () => sessionStorage.getItem(USER_KEY);
  const now = () => new Date().toISOString();
  const read = () => JSON.parse(localStorage.getItem(KEY)) || seed();

  function write(change) {
    const data = read();
    const result = change(data);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      throw new Error("Bộ nhớ demo đã đầy. Hãy dùng ảnh nhỏ hơn.");
    }
    listeners.forEach((fn) => fn());
    return result;
  }
  const log = (d, ticket_id, kind, body) =>
    d.comments.push({ id: d.next++, ticket_id, author: me(), kind, body, created_at: now() });

  function setUser(id) {
    if (id) sessionStorage.setItem(USER_KEY, id);
    else sessionStorage.removeItem(USER_KEY);
    userListeners.forEach((fn) => fn(id));
  }

  return {
    onUser(cb) {
      userListeners.add(cb);
      cb(me());
      return () => userListeners.delete(cb);
    },
    // Chỉ có ở bản demo: danh sách người để bấm vào thử, không cần mật khẩu.
    demoMembers: () => read().members,
    async signIn(id) { setUser(id); },
    async signUp({ name, email }) {
      write((d) => {
        if (d.members.some((m) => m.email === email.toLowerCase())) throw new Error("Email này đã có tài khoản.");
        d.members.push({ id: `u${d.next++}`, name, email: email.toLowerCase(), status: "pending", is_admin: false, created_at: now() });
      });
    },
    async signOut() { setUser(null); },

    async load() {
      const d = read();
      return {
        members: d.members,
        options: d.options.sort((a, b) => a.sort - b.sort),
        tickets: d.tickets
          .map((t) => ({
            ...t,
            commentCount: d.comments.filter((c) => c.ticket_id === t.id && c.kind === "comment").length,
            imageCount: d.images.filter((i) => i.ticket_id === t.id).length,
          }))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
      };
    },
    async detail(id) {
      const d = read();
      return { history: d.comments.filter((c) => c.ticket_id === id), images: d.images.filter((i) => i.ticket_id === id) };
    },
    async create(fields, files) {
      const urls = await Promise.all(files.map(readFile));
      return write((d) => {
        const id = d.next++;
        d.tickets.push({ id, ...fields, status: "chua-fix", reporter: me(), created_at: now(), updated_at: now() });
        urls.forEach((url) => d.images.push({ id: d.next++, ticket_id: id, url }));
        return { id };
      });
    },
    async update(id, patch, { onlyIfFree = false } = {}) {
      write((d) => {
        const t = d.tickets.find((x) => x.id === id);
        if (onlyIfFree && t.assignee) throw new Error("Người khác vừa nhận bug này trước bạn.");
        const old = { ...t };
        Object.assign(t, patch, { updated_at: now() });
        if (t.assignee !== old.assignee) {
          log(d, id, "event", !t.assignee ? "Bỏ người fix" : t.assignee === me() ? "Nhận fix bug này" : `Giao cho ${byId(d.members, t.assignee).name}`);
        }
        if (t.status !== old.status) {
          log(d, id, "event", `Chuyển trạng thái: ${byId(STATUSES, old.status).name} → ${byId(STATUSES, t.status).name}`);
        }
      });
    },
    async setMemberStatus(id, status) {
      write((d) => { byId(d.members, id).status = status; });
    },
    async addOption(option) {
      write((d) => { checkName(d, option); d.options.push({ id: `o${d.next++}`, ...option }); });
    },
    async updateOption(id, patch) {
      write((d) => {
        const o = byId(d.options, id);
        Object.assign(o, patch);
        checkName(d, o);
      });
    },
    async deleteOption(id) {
      write((d) => {
        const { category } = byId(d.options, id);
        if (d.tickets.some((t) => t[category] === id)) {
          throw new Error("Đang có bug dùng lựa chọn này nên chưa xóa được. Hãy đổi các bug đó sang lựa chọn khác, hoặc chỉ sửa tên.");
        }
        d.options = d.options.filter((o) => o.id !== id);
      });
    },
    async comment(id, body) {
      write((d) => {
        log(d, id, "comment", body);
        d.tickets.find((t) => t.id === id).updated_at = now();
      });
    },
    async addImages(id, files) {
      const urls = await Promise.all(files.map(readFile));
      write((d) => urls.forEach((url) => d.images.push({ id: d.next++, ticket_id: id, url })));
    },
    subscribe(onChange, onLive) {
      const onStorage = (e) => e.key === KEY && onChange();
      listeners.add(onChange);
      window.addEventListener("storage", onStorage);
      onLive(true);
      onChange();
      return () => {
        listeners.delete(onChange);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}
