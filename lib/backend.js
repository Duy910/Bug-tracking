import { demoBackend } from "./demo";
import { supabaseBackend } from "./supabase";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

// Hai backend có cùng các hàm. Chưa cấu hình Supabase thì chạy demo.
export const isDemo = !(url && key);
export const backend = isDemo ? demoBackend() : supabaseBackend(url, key);
