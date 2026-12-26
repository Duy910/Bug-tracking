"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "./App";
import OptionPicker from "./OptionPicker";
import { Chips, Select, assignable, headline, nameOf } from "./ui";
import { backend } from "@/lib/backend";
import { CATEGORIES, STATUSES, byId, lastProject, rememberProject, sameName, switchProject } from "@/lib/config";

const NONE = "none";
const EMPTY = { project: "", platform: "", type: "", priority: "", assignee: "" };

export default function Board() {
  const { tickets, members, options, refresh } = useApp();
  const [saved, setF] = useState(() => ({ ...EMPTY, project: lastProject(options) }));
  // Project đang lọc vừa bị xóa thì coi như chưa lọc.
  const f = byId(options, saved.project) ? saved : { ...saved, project: "" };
  const [picked, setPicked] = useState(null); // null = xem bình thường, Set = đang chọn bug để xóa
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (value) => setF({ ...f, [key]: value });

  const setProject = (id) => {
    rememberProject(id);
    setF({ ...f, ...switchProject(options, id, f) });
  };

  const rank = (t) => byId(options, t.priority)?.sort ?? 1e9; // không có ưu tiên thì xếp cuối
  // So theo tên: lọc "X" khi chưa chọn project thì gồm nền tảng X của mọi project.
  const matches = (t, { id, perProject }) => {
    if (!f[id] || t[id] === f[id]) return true;
    const want = byId(options, f[id]);
    if (!want) return true;
    const has = byId(options, t[id]);
    return Boolean(perProject && has && sameName(want, has));
  };
  const shown = tickets
    .filter((t) => CATEGORIES.every((c) => matches(t, c)))
    .filter((t) => !f.assignee || (t.assignee || NONE) === f.assignee)
    .sort((a, b) => rank(a) - rank(b)); // tickets đã xếp mới nhất trước, sort giữ nguyên thứ tự đó

  // Chỉ xóa bug đang nhìn thấy: bug bị bộ lọc che đi thì không tính, dù đã chọn trước đó.
  const doomed = picked ? shown.filter((t) => picked.has(t.id)) : [];
  const pick = (list, on) => {
    const next = new Set(picked);
    for (const t of list) on ? next.add(t.id) : next.delete(t.id);
    setPicked(next);
    setAsking(false);
  };
  const stopPicking = () => { setPicked(null); setAsking(false); setError(""); };

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await backend.deleteTickets(doomed.map((t) => t.id));
      stopPicking();
    } catch (e) {
      setError(e.message);
      setAsking(false);
    }
    await refresh();
    setBusy(false);
  }

  return (
    <>
      <div className="page-head">
        <h1>Bảng bug</h1>
        <span className="who">{shown.length} / {tickets.filter((t) => !f.project || t.project === f.project).length} bug</span>
      </div>
      <div className="filters">
        {CATEGORIES.map((c) => (
          <OptionPicker key={c.id} category={c.id} empty="Tất cả" value={f[c.id]} project={f.project} onProject={setProject}
            onChange={c.id === "project" ? setProject : set(c.id)} />
        ))}
        <Select label="Người fix" empty="Tất cả" value={f.assignee} onChange={set("assignee")} options={[...assignable(members, f.assignee), { id: NONE, name: "Chưa ai nhận" }]} />
        <button className="btn ghost" onClick={() => { rememberProject(""); setF(EMPTY); }}>Bỏ lọc</button>
      </div>
      {!picked && tickets.length > 0 && <div className="above"><button className="btn" onClick={() => setPicked(new Set())}>Xóa bug</button></div>}
      <div className="board">
        {STATUSES.map((s) => {
          const col = shown.filter((t) => t.status === s.id);
          return (
            <section className={`col st-${s.id}`} key={s.id}>
              <h2>{s.name} <span>{col.length}</span></h2>
              {picked && col.length > 0 && (
                <label className="pickall">
                  <input type="checkbox" disabled={busy} checked={col.every((t) => picked.has(t.id))} onChange={(e) => pick(col, e.target.checked)} />
                  Chọn cả cột
                </label>
              )}
              {col.length === 0 && <div className="empty">Không có bug</div>}
              {col.map((t) => {
                const body = (
                  <>
                    <span className="t">{headline(t)}</span>
                    <Chips t={t} />
                    <span className="meta">
                      <b>{t.assignee ? `${nameOf(members, t.assignee)} fix` : "Chưa ai nhận"}</b>
                      {t.imageCount > 0 && <span>· {t.imageCount} ảnh</span>}
                      {t.commentCount > 0 && <span>· {t.commentCount} bình luận</span>}
                    </span>
                  </>
                );
                return picked ? (
                  <label key={t.id} className="card pick">
                    <input type="checkbox" disabled={busy} checked={picked.has(t.id)} onChange={(e) => pick([t], e.target.checked)} />
                    {body}
                  </label>
                ) : (
                  <Link key={t.id} href={`/bug?id=${t.id}`} className="card">{body}</Link>
                );
              })}
            </section>
          );
        })}
      </div>
      {picked && (
        <div className="panel picking" role="region" aria-label="Xóa bug">
          <span role="status">
            {asking
              ? `Xóa vĩnh viễn ${doomed.length} bug cùng bình luận và ảnh? Không khôi phục được.`
              : doomed.length ? `Đã chọn ${doomed.length} bug.` : "Bấm vào các bug cần xóa."}
          </span>
          {asking ? (
            <>
              <button className="btn danger" disabled={busy || !doomed.length} onClick={remove}>{busy ? "Đang xóa…" : `Xóa ${doomed.length} bug`}</button>
              <button className="btn" disabled={busy} onClick={() => setAsking(false)}>Không xóa</button>
            </>
          ) : (
            <>
              <button className="btn danger" disabled={!doomed.length} onClick={() => setAsking(true)}>Xóa…</button>
              <button className="btn" onClick={stopPicking}>Hủy</button>
            </>
          )}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      )}
    </>
  );
}
