// Project, nền tảng, loại, ưu tiên được sửa ngay trên trang (nút bánh răng), không nằm ở đây.
export const CATEGORIES = [
  { id: "project", name: "Project" },
  { id: "platform", name: "Nền tảng" },
  { id: "type", name: "Loại" },
  { id: "priority", name: "Ưu tiên" },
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
