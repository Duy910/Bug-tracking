import { supabaseBackend } from "./supabase";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

// null = chưa điền 2 biến Supabase, trang chỉ hiện hướng dẫn cấu hình.
export const backend = url && key ? supabaseBackend(url, key) : null;
