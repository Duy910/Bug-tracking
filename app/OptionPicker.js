"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./App";
import { Select } from "./ui";
import { backend } from "@/lib/backend";
import { CATEGORIES, COLORS, byId } from "@/lib/config";

// Ô chọn của một hạng mục, kèm nút bánh răng để thêm / sửa / xóa lựa chọn.
export default function OptionPicker({ category, label, ...rest }) {
  const { options } = useApp();
  const [open, setOpen] = useState(false);
  const title = byId(CATEGORIES, category).name;
  return (
    <div className="optpick">
      <Select label={label || title} options={options.filter((o) => o.category === category)} {...rest} />
      <button type="button" className="gear" aria-label={`Cài đặt ${title}`} title={`Thêm, sửa, xóa ${title}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
      {open && <Editor category={category} title={title} onClose={() => setOpen(false)} />}
    </div>
  );
}

const Colors = ({ value, onChange, label }) => (
  <select className={`c-${value} color`} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
    {COLORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
  </select>
);

function Editor({ category, title, onClose }) {
  const { options, tickets, refresh } = useApp();
  const list = options.filter((o) => o.category === category);
  const dialog = useRef(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("gray");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { dialog.current.showModal(); }, []);

  async function run(action) {
    setBusy(true);
    setError("");
    let ok = true;
    try {
      await action();
    } catch (e) {
      setError(e.message);
      ok = false;
    }
    await refresh();
    setBusy(false);
    return ok;
  }

  async function add(e) {
    e.preventDefault();
    e.stopPropagation(); // hộp này có thể đang mở từ trong form báo bug
    if (!name.trim()) return;
    const sort = Math.max(0, ...list.map((o) => o.sort)) + 1;
    if (await run(() => backend.addOption({ category, name: name.trim(), color, sort }))) setName("");
  }

  const moveUp = (i) => run(async () => {
    const order = [...list];
    [order[i - 1], order[i]] = [order[i], order[i - 1]];
    for (const [k, o] of order.entries()) if (o.sort !== k + 1) await backend.updateOption(o.id, { sort: k + 1 });
  });

  return createPortal(
    <dialog ref={dialog} className="editor" aria-label={`Cài đặt ${title}`} onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <div className="stack">
        <div className="page-head">
          <h2>Cài đặt {title}</h2>
          <button type="button" className="btn ghost" onClick={() => dialog.current.close()}>Đóng</button>
        </div>
        {category === "priority" && <p className="who">Mục ở trên được xếp trước trên bảng.</p>}
        <ul className="optlist">
          {list.map((o, i) => (
            <Row key={o.id} o={o} first={i === 0} busy={busy} run={run}
              used={tickets.filter((t) => t[category] === o.id).length} onUp={() => moveUp(i)} />
          ))}
        </ul>
        {error && <div className="error" role="alert">{error}</div>}
        <form className="optadd" onSubmit={add}>
          <input aria-label="Tên lựa chọn mới" placeholder={`Thêm ${title.toLowerCase()} mới`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <Colors value={color} onChange={setColor} label="Màu của lựa chọn mới" />
          <button className="btn primary" disabled={busy || !name.trim()}>Thêm</button>
        </form>
      </div>
    </dialog>,
    document.body
  );
}

function Row({ o, first, used, busy, run, onUp }) {
  const [name, setName] = useState(o.name);
  const [asking, setAsking] = useState(false);
  useEffect(() => setName(o.name), [o.name]); // người kia vừa đổi tên
  const dirty = name.trim() && name.trim() !== o.name;
  const save = () => run(() => backend.updateOption(o.id, { name: name.trim() }));

  if (asking) {
    return (
      <li className="ask">
        <span>Xóa “{o.name}”?</span>
        <button type="button" className="btn danger" disabled={busy} onClick={() => run(() => backend.deleteOption(o.id)).then(() => setAsking(false))}>Xóa</button>
        <button type="button" className="btn" onClick={() => setAsking(false)}>Giữ lại</button>
      </li>
    );
  }
  return (
    <li>
      <button type="button" className="btn ghost up" aria-label={`Đưa ${o.name} lên trên`} title="Đưa lên trên" disabled={first || busy} onClick={onUp}>↑</button>
      <input aria-label={`Tên của ${o.name}`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && dirty && save()} />
      <Colors value={o.color} label={`Màu của ${o.name}`} onChange={(c) => run(() => backend.updateOption(o.id, { color: c }))} />
      {dirty
        ? <button type="button" className="btn primary" disabled={busy} onClick={save}>Lưu</button>
        : <button type="button" className="btn" disabled={busy || used > 0} title={used ? `Đang có ${used} bug dùng, chưa xóa được` : ""} onClick={() => setAsking(true)}>{used ? `${used} bug` : "Xóa"}</button>}
    </li>
  );
}
