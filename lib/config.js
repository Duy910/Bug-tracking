// Project, nền tảng, loại, ưu tiên được sửa ngay trên trang (nút bánh răng), không nằm ở đây.
export const CATEGORIES = [
  { id: "project", name: "Project" },
  { id: "platform", name: "Nền tảng", perProject: true },
  { id: "type", name: "Loại", perProject: true },
  { id: "priority", name: "Ưu tiên", perProject: true },
];

// Màu nhãn: mỗi id có một lớp .c-<id> trong globals.css, đọc được ở cả nền sáng và tối.
export const COLORS = [
  { id: "gray", name: "Xám" },
  { id: "blue", name: "Xanh dương" },
  { id: "teal", name: "Xanh ngọc" },
  { id: "green", name: "Xanh lá" },
  { id: "orange", name: "Cam" },
  { id: "red", name: "Đỏ" },
  { id: "pink", name: "Hồng" },
  { id: "purple", name: "Tím" },
  { id: "black", name: "Đen" },
];

// Đổi trạng thái ở đây thì phải đổi cả trong supabase/schema.sql.
export const STATUSES = [
  { id: "chua-fix", name: "Chưa fix" },
  { id: "dang-fix", name: "Đang fix" },
  { id: "da-fix", name: "Đã fix" },
];

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const MAX_IMAGE_MB = 5;
export const MIN_PASSWORD = 8;

export const byId = (list, id) => list.find((i) => i.id === id);

const key = (o) => o.name.trim().toLowerCase();
export const sameName = (a, b) => key(a) === key(b);

// Lựa chọn của một hạng mục. Nền tảng, loại, ưu tiên chỉ lấy của project đang chọn;
// chưa chọn project (bộ lọc trên bảng) thì gộp các tên trùng nhau giữa các project.
export function optionsIn(options, category, project) {
  const list = options.filter((o) => o.category === category);
  if (!byId(CATEGORIES, category).perProject) return list;
  if (project) return list.filter((o) => o.project_id === project);
  return list.filter((o, i) => list.findIndex((x) => sameName(x, o)) === i);
}

// Project đang xem trên bảng, nhớ trên máy này để mở bug rồi quay lại không phải chọn lại.
const PROJECT = "bt-project";
export const rememberProject = (id) => localStorage.setItem(PROJECT, id);
export const lastProject = (options) => byId(options, localStorage.getItem(PROJECT))?.id || "";

// Đổi project: giữ nền tảng / loại / ưu tiên nếu project mới có mục cùng tên, không thì bỏ trống.
export function switchProject(options, project, picked) {
  const next = { project };
  for (const { id: category } of CATEGORIES.filter((c) => c.perProject)) {
    const old = byId(options, picked[category]);
    next[category] = (old && optionsIn(options, category, project).find((o) => sameName(o, old))?.id) || "";
  }
  return next;
}
