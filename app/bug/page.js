"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "../App";
import OptionPicker from "../OptionPicker";
import { Chips, ImagePicker, Select, assignable, headline, nameOf } from "../ui";
import { backend } from "@/lib/backend";
import { CATEGORIES, STATUSES, switchProject } from "@/lib/config";

const when = (iso) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

export default function Page() {
  return <Suspense><Loader /></Suspense>;
}

function Loader() {
  const id = Number(useSearchParams().get("id"));
  const t = useApp().tickets.find((x) => x.id === id);
  if (!t) return <p>Không tìm thấy bug này. <Link href="/">Về bảng</Link></p>;
  return <Bug key={id} t={t} />;
}

function Bug({ t }) {
  const { members, options, me, version, refresh } = useApp();
  const [detail, setDetail] = useState(null);
  const [comment, setComment] = useState("");
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const warning = sessionStorage.getItem("bt-warning");
    if (warning) setError(warning);
    sessionStorage.removeItem("bt-warning");
  }, []);

  useEffect(() => {
    let stale = false;
    backend.detail(t.id).then(
      (d) => !stale && setDetail(d),
      (e) => !stale && setError(`Không tải được lịch sử: ${e.message}`)
    );
    return () => { stale = true; };
  }, [t.id, version]);

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message);
    }
    await refresh();
    setBusy(false);
  }

  const setStatus = (status) => run(() =>
    // Bấm "Đang fix" khi chưa ai nhận = tự nhận bug.
    status === "dang-fix" && !t.assignee
      ? backend.update(t.id, { status, assignee: me.id }, { onlyIfFree: true })
      : backend.update(t.id, { status })
  );

  const setOption = (category, id) => {
    const patch = category === "project" ? switchProject(options, id, t) : { [category]: id };
    run(() => backend.update(t.id, Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v || null]))));
  };

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await backend.deleteTickets([t.id]);
      router.push("/");
    } catch (e) {
      setError(e.message);
      setAsking(false);
      setBusy(false);
    }
    await refresh();
  }

  const send = (e) => {
    e.preventDefault();
    run(async () => {
      if (files.length) {
        await backend.addImages(t.id, files);
        setFiles([]);
      }
      if (comment.trim()) {
        await backend.comment(t.id, comment.trim());
        setComment("");
      }
    });
  };

  const rest = t.description.trim().split("\n").slice(1).join("\n").trim();
  return (
    <>
      <p><Link href="/" className="btn ghost">← Về bảng</Link></p>
      <div className="page-head"><h1>{headline(t)}</h1></div>
      <div className="statusbar" role="group" aria-label="Trạng thái">
        {STATUSES.map((s) => (
          <button key={s.id} className={`st-${s.id}`} aria-pressed={s.id === t.status} disabled={busy || s.id === t.status} onClick={() => setStatus(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="detail">
        <div className="side">
          <section className="panel">
            <Chips t={t} />
            {rest && <p className="desc">{rest}</p>}
            {detail?.images.length > 0 && (
              <div className="shots">
                {detail.images.map((i) => <a key={i.id} href={i.url} target="_blank" rel="noreferrer"><img src={i.url} alt="Ảnh chụp bug" /></a>)}
              </div>
            )}
          </section>
          <section className="panel">
            <h2>Tiến độ &amp; bình luận</h2>
            {detail?.history.length === 0 && <span className="who">Chưa có cập nhật nào.</span>}
            <ol className="history">
              {detail?.history.map((h) => (
                <li key={h.id} className={h.kind === "event" ? "sys" : ""}>
                  <span className="who-line"><b>{nameOf(members, h.author)}</b> · {when(h.created_at)}</span>
                  <p>{h.body}</p>
                </li>
              ))}
            </ol>
            <form className="stack" onSubmit={send}>
              <label>Cập nhật tiến độ
                <textarea value={comment} maxLength={5000} onChange={(e) => setComment(e.target.value)} placeholder="VD: Đã tìm ra nguyên nhân, đang sửa…" />
              </label>
              <ImagePicker files={files} onChange={setFiles} />
              <div><button className="btn primary" disabled={busy || (!comment.trim() && !files.length)}>Gửi cập nhật</button></div>
            </form>
          </section>
        </div>
        <aside className="panel">
          <Select label="Người fix" empty="Chưa ai nhận" disabled={busy} value={t.assignee || ""} options={assignable(members, t.assignee)}
            onChange={(id) => run(() => backend.update(t.id, { assignee: id || null }))} />
          {t.assignee !== me.id && (
            <button className="btn" disabled={busy} onClick={() => run(() => backend.update(t.id, { assignee: me.id }, { onlyIfFree: !t.assignee }))}>
              {t.assignee ? "Chuyển sang tôi fix" : "Tôi nhận bug này"}
            </button>
          )}
          {CATEGORIES.map((c) => (
            <OptionPicker key={c.id} category={c.id} disabled={busy} value={t[c.id] || ""} project={t.project}
              empty={c.id === "project" ? undefined : "Chưa chọn"} onChange={(id) => setOption(c.id, id)} />
          ))}
          <dl>
            <dt>Người báo</dt><dd>{nameOf(members, t.reporter)}</dd>
            <dt>Báo lúc</dt><dd>{when(t.created_at)}</dd>
            <dt>Cập nhật</dt><dd>{when(t.updated_at)}</dd>
          </dl>
          {me.is_admin && !asking && <button className="btn" disabled={busy} onClick={() => setAsking(true)}>Xóa bug…</button>}
          {me.is_admin && asking && (
            <div className="stack" role="group" aria-label="Xác nhận xóa">
              <span role="status">Xóa vĩnh viễn bug này cùng bình luận và ảnh? Không khôi phục được.</span>
              <button className="btn danger" disabled={busy} onClick={remove}>{busy ? "Đang xóa…" : "Xóa bug này"}</button>
              <button className="btn" disabled={busy} onClick={() => setAsking(false)}>Không xóa</button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
