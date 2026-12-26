"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "./App";
import { Select } from "./ui";
import { backend } from "@/lib/backend";
import { CATEGORIES, COLORS, byId, optionsIn, sameName } from "@/lib/config";

// Ô chọn của một hạng mục, kèm nút bánh răng để thêm / sửa / xóa lựa chọn.
// project: project đang chọn ở nơi đặt ô này. onProject: đổi project đó khi chọn từ popup.
export default function OptionPicker({ category, label, project, onProject, ...rest }) {
  const { options } = useApp();
  const [open, setOpen] = useState(false);
  const { name: title, perProject } = byId(CATEGORIES, category);
  const scope = perProject ? byId(options, project) : null;
  return (
    <div className={`optpick ${perProject ? "" : "main"}`}>
      <Select label={label || title} options={optionsIn(options, category, project)} {...rest} />
      <button type="button" className="gear" aria-label={`Cài đặt ${title}`} title={`Thêm, sửa, xóa ${title}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
      {open && (perProject && !scope
        ? <ChooseProject title={title} onPick={onProject} onClose={() => setOpen(false)} />
        : <Editor category={category} title={title} scope={scope} onClose={() => setOpen(false)} />)}
    </div>
  );
}

const Colors = ({ value, onChange, label }) => (
  <select className={`c-${value} color`} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
    {COLORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
  </select>
);

// Hộp thoại. Phím Esc đi qua sự kiện close, các cách đóng khác gọi thẳng onClose.
function Modal({ title, onClose, children }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return createPortal(
    <dialog ref={dialog} className="editor" aria-label={title} onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="stack">
        <div className="page-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost" onClick={onClose}>Đóng</button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body
  );
}

// Bấm bánh răng khi chưa chọn project. Chọn xong thì popup này được thay bằng hộp cài đặt.
function ChooseProject({ title, onPick, onClose }) {
  const projects = optionsIn(useApp().options, "project");
  return (
    <Modal title="Hãy chọn project trước" onClose={onClose}>
      <p className="who">
        {projects.length ? `${title} được lưu riêng cho từng project. Bạn muốn cài đặt cho project nào?` : "Chưa có project nào. Hãy thêm bằng bánh răng cạnh ô Project."}
      </p>
      <div className="choices">
        {projects.map((p) => <button key={p.id} type="button" className="btn" onClick={() => onPick(p.id)}>{p.name}</button>)}
      </div>
    </Modal>
  );
}

function Editor({ category, title, scope, onClose }) {
  const { options, tickets, refresh } = useApp();
  const list = optionsIn(options, category, scope?.id);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("gray");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    if (await run(() => backend.addOption({ category, name: name.trim(), color, sort, project_id: scope.id }))) setName("");
  }

  const bugsOf = (o) => tickets.filter((t) => t[category] === o.id);
  // Nói rõ xóa thì ảnh hưởng gì: project mất theo bug và lựa chọn của nó, còn mục khác chỉ làm ô đó của bug thành trống.
  const loses = (o) => {
    if (scope) return bugsOf(o).length ? `? ${bugsOf(o).length} bug đang dùng sẽ thành “Chưa chọn”.` : "?";
    const n = (c) => optionsIn(options, c, o.id).length;
    const parts = [[bugsOf(o).length, "bug (kèm bình luận, ảnh)"], [n("platform"), "nền tảng"], [n("type"), "loại"], [n("priority"), "ưu tiên"]];
    const text = parts.filter(([count]) => count > 0).map(([count, what]) => `${count} ${what}`).join(", ");
    return `${text && ` cùng ${text}`}? Không khôi phục được.`;
  };
  // Database không cho xóa project còn bug, nên xóa bug trước.
  const remove = (o) => run(async () => {
    const bugs = scope ? [] : bugsOf(o);
    if (bugs.length) await backend.deleteTickets(bugs.map((t) => t.id));
    await backend.deleteOption(o.id);
  });

  const moveUp = (i) => run(async () => {
    const order = [...list];
    [order[i - 1], order[i]] = [order[i], order[i - 1]];
    for (const [k, o] of order.entries()) if (o.sort !== k + 1) await backend.updateOption(o.id, { sort: k + 1 });
  });

  return (
    <Modal title={scope ? `Cài đặt ${title} – ${scope.name}` : `Cài đặt ${title}`} onClose={onClose}>
      {category === "priority" && <p className="who">Mục ở trên được xếp trước trên bảng.</p>}
      {!creating && <ul className="optlist">
        {list.map((o, i) => (
          <Row key={o.id} o={o} first={i === 0} busy={busy} run={run} loses={loses(o)}
            onDelete={() => remove(o)} onUp={() => moveUp(i)} />
        ))}
      </ul>}
      {creating && (
        <NewProject taken={list} busy={busy} onCancel={() => { setCreating(false); setError(""); }}
          onCreate={async (p) => { if (await run(() => backend.addProject(p))) setCreating(false); }} />
      )}
      {error && <div className="error" role="alert">{error}</div>}
      {!scope && !creating && (
        <div><button type="button" className="btn primary" disabled={busy} onClick={() => { setCreating(true); setError(""); }}>+ Thêm project mới</button></div>
      )}
      {scope && <form className="optadd" onSubmit={add}>
        <input aria-label="Tên lựa chọn mới" placeholder={`Thêm ${title.toLowerCase()} mới`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Colors value={color} onChange={setColor} label="Màu của lựa chọn mới" />
        <button className="btn primary" disabled={busy || !name.trim()}>Thêm</button>
      </form>}
    </Modal>
  );
}

// Tạo project kèm luôn nền tảng, loại, ưu tiên. Các phần đó được phép bỏ trống.
function NewProject({ taken, busy, onCreate, onCancel }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("gray");
  const [platforms, setPlatforms] = useState(BLANK);
  const [types, setTypes] = useState(BLANK);
  const [priorities, setPriorities] = useState(BLANK);
  const exists = taken.some((o) => sameName(o, { name }));

  function submit(e) {
    e.preventDefault();
    e.stopPropagation();
    const sort = Math.max(0, ...taken.map((o) => o.sort)) + 1;
    // Tên đang gõ dở mà chưa bấm Thêm vẫn được tính.
    onCreate({ name: name.trim(), color, sort, platforms: withDraft(platforms), types: withDraft(types), priorities: withDraft(priorities) });
  }

  return (
    <form className="stack" onSubmit={submit}>
      <h3>Project mới</h3>
      <div className="optadd first">
        <input autoFocus aria-label="Tên project" placeholder="Tên project" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <Colors value={color} onChange={setColor} label="Màu của project" />
      </div>
      {exists && <div className="error" role="alert">Đã có project tên này.</div>}
      <Drafts title="Nền tảng" value={platforms} onChange={setPlatforms} />
      <Drafts title="Loại" value={types} onChange={setTypes} />
      <Drafts title="Ưu tiên" value={priorities} onChange={setPriorities} />
      <div className="acts">
        <button className="btn primary" disabled={busy || !name.trim() || exists}>{busy ? "Đang tạo…" : "Tạo project"}</button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

const BLANK = { list: [], name: "", color: "gray" };
const isNew = (v) => v.name.trim() && !v.list.some((o) => sameName(o, v));
const withDraft = (v) => (isNew(v) ? [...v.list, { name: v.name.trim(), color: v.color }] : v.list);

function Drafts({ title, value, onChange }) {
  const add = () => isNew(value) && onChange({ ...BLANK, list: withDraft(value) });
  return (
    <fieldset className="drafts">
      <legend>{title} <span className="hint">Có thể bỏ trống, thêm sau cũng được.</span></legend>
      {value.list.length > 0 && (
        <ul>
          {value.list.map((o) => (
            <li key={o.name} className={`chip c-${o.color}`}>
              {o.name}
              <button type="button" aria-label={`Bỏ ${o.name}`} onClick={() => onChange({ ...value, list: value.list.filter((x) => x !== o) })}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="optadd first">
        <input aria-label={`Thêm ${title.toLowerCase()}`} placeholder={`Thêm ${title.toLowerCase()}`} value={value.name} maxLength={60}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <Colors value={value.color} label={`Màu của ${title.toLowerCase()} mới`} onChange={(color) => onChange({ ...value, color })} />
        <button type="button" className="btn" disabled={!isNew(value)} onClick={add}>Thêm</button>
      </div>
      {value.name.trim() && !isNew(value) && <div className="error" role="alert">Tên này đã thêm rồi.</div>}
    </fieldset>
  );
}

function Row({ o, first, busy, run, loses, onDelete, onUp }) {
  const [name, setName] = useState(o.name);
  const [asking, setAsking] = useState(false);
  useEffect(() => setName(o.name), [o.name]); // người kia vừa đổi tên
  const dirty = name.trim() && name.trim() !== o.name;
  const save = () => run(() => backend.updateOption(o.id, { name: name.trim() }));

  if (asking) {
    return (
      <li className="ask">
        <span>Xóa “{o.name}”{loses}</span>
        <button type="button" className="btn danger" disabled={busy} onClick={() => onDelete().then(() => setAsking(false))}>Xóa</button>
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
        : <button type="button" className="btn" disabled={busy} onClick={() => setAsking(true)}>Xóa</button>}
    </li>
  );
}
