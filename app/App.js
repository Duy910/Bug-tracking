"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { backend } from "@/lib/backend";
import { byId } from "@/lib/config";
import Login from "./Login";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export default function App({ children }) {
  return backend ? <Account>{children}</Account> : <NotConfigured />;
}

const NotConfigured = () => (
  <main className="login">
    <div className="box">
      <h1>Chưa nối Supabase</h1>
      <p>Điền <code>NEXT_PUBLIC_SUPABASE_URL</code> và <code>NEXT_PUBLIC_SUPABASE_KEY</code> vào file <code>.env.local</code> (hoặc phần biến môi trường của nơi deploy), rồi chạy lại trang. Các bước nằm trong README.md.</p>
    </div>
  </main>
);

function Account({ children }) {
  const [userId, setUserId] = useState(undefined); // undefined = chưa biết, null = chưa đăng nhập
  useEffect(() => backend.onUser(setUserId), []);

  if (userId === undefined) return <p className="center">Đang tải…</p>;
  if (!userId) return <Login />;
  return <Workspace key={userId} userId={userId}>{children}</Workspace>;
}

function Workspace({ userId, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [version, setVersion] = useState(0); // tăng mỗi lần dữ liệu đổi, để trang chi tiết tải lại
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++request.current;
    try {
      const next = await backend.load();
      if (mine !== request.current) return; // đã có lần tải mới hơn
      setData(next);
      setError("");
      setVersion((v) => v + 1);
    } catch (e) {
      if (mine === request.current) setError(`Không tải được dữ liệu: ${e.message}`);
    }
  }, []);

  useEffect(() => {
    let timer;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 100); // gộp nhiều thay đổi liền nhau thành một lần tải
    };
    const onVisible = () => document.visibilityState === "visible" && soon();
    soon();
    const stop = backend.subscribe(soon, setLive);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const account = data && byId(data.members, userId);
  const me = account?.status === "approved" ? account : null;
  const waiting = me?.is_admin ? data.members.filter((m) => m.status === "pending").length : 0;
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link href="/" className="brand">Bug tracker <small>Media tool</small></Link>
          <span className={`live ${live ? "on" : ""}`} role="status">{live ? "Trực tiếp" : "Đang kết nối lại…"}</span>
          <nav>
            {me && <Link href="/new" className="btn primary">+ Báo bug</Link>}
            {me?.is_admin && (
              <Link href="/members" className="btn">
                Thành viên {waiting > 0 && <span className="badge">{waiting} chờ duyệt</span>}
              </Link>
            )}
            {account && <span className="who">{account.name}</span>}
            <button className="btn ghost" onClick={() => backend.signOut()}>Đăng xuất</button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {error && (
          <p className="error" role="alert">{error} <button className="btn" onClick={refresh}>Thử lại</button></p>
        )}
        {!data && !error && <p>Đang tải…</p>}
        {data && !me && (
          <section className="panel notice">
            <h1>{account?.status === "rejected" ? "Tài khoản không được duyệt" : "Đang chờ duyệt"}</h1>
            <p>
              {account?.status === "rejected"
                ? "Admin đã từ chối hoặc thu quyền của tài khoản này. Hãy liên hệ admin nếu bạn nghĩ đây là nhầm lẫn."
                : "Tài khoản của bạn đã được gửi tới admin. Trang sẽ tự mở khi được duyệt, bạn không cần tải lại."}
            </p>
          </section>
        )}
        {me && <Ctx.Provider value={{ ...data, me, version, refresh }}>{children}</Ctx.Provider>}
      </main>
    </>
  );
}
