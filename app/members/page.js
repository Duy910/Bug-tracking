"use client";

import { useState } from "react";
import { useApp } from "../App";
import { backend } from "@/lib/backend";

const when = (iso) => new Date(iso).toLocaleDateString("vi-VN");

export default function Members() {
  const { members, me, refresh } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!me.is_admin) return <p>Chỉ admin mới xem được trang này.</p>;

  async function set(id, status) {
    setBusy(true);
    setError("");
    try {
      await backend.setMemberStatus(id, status);
    } catch (e) {
      setError(e.message);
    }
    await refresh();
    setBusy(false);
  }

  const group = (status) => members.filter((m) => m.status === status);
  const Section = ({ title, status, empty, children }) => (
    <section className="panel">
      <h2>{title} ({group(status).length})</h2>
      {group(status).length === 0 && <span className="who">{empty}</span>}
      <ul className="people">
        {group(status).map((m) => (
          <li key={m.id}>
            <div><b>{m.name}</b>{m.is_admin && <span className="chip">admin</span>}<br /><span className="who">{m.email} · đăng ký {when(m.created_at)}</span></div>
            <div className="acts">{children(m)}</div>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <div className="page-head"><h1>Thành viên</h1></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack form">
        {Section({ title: "Chờ duyệt", status: "pending", empty: "Không có ai đang chờ.", children: (m) => (
          <>
            <button className="btn primary" disabled={busy} onClick={() => set(m.id, "approved")}>Duyệt</button>
            <button className="btn" disabled={busy} onClick={() => set(m.id, "rejected")}>Từ chối</button>
          </>
        ) })}
        {Section({ title: "Đang dùng", status: "approved", empty: "", children: (m) =>
          m.id !== me.id && <button className="btn" disabled={busy} onClick={() => set(m.id, "rejected")}>Thu quyền</button> })}
        {group("rejected").length > 0 && Section({ title: "Đã từ chối hoặc thu quyền", status: "rejected", empty: "", children: (m) =>
          <button className="btn" disabled={busy} onClick={() => set(m.id, "approved")}>Cấp quyền</button> })}
      </div>
    </>
  );
}
