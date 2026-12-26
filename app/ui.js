"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./App";
import { IMAGE_TYPES, MAX_IMAGE_MB, byId } from "@/lib/config";

export const nameOf = (members, id) => byId(members, id)?.name || "Không rõ";
// Người chọn được để giao bug: đã duyệt, cộng người đang giữ bug dù đã bị thu quyền.
export const assignable = (members, current) => members.filter((m) => m.status === "approved" || m.id === current);
export const headline = (t) => t.description.trim().split("\n")[0];

export function Select({ label, value, onChange, options, empty, ...rest }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
        {empty && <option value="">{empty}</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}

export function Chips({ t }) {
  const { options } = useApp();
  return (
    <div className="meta">
      {["platform", "priority", "project", "type"].map((category) => {
        const o = byId(options, t[category]);
        return o && <span key={category} className={`chip c-${o.color}`}>{o.name}</span>;
      })}
      <span className="num">#{t.id}</span>
    </div>
  );
}

// Chọn ảnh từ máy, kéo thả, hoặc Ctrl+V ở bất cứ đâu trên trang.
export function ImagePicker({ files, onChange }) {
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const add = useRef(null);
  add.current = (list) => {
    const bad = list.find((f) => !IMAGE_TYPES.includes(f.type) || f.size > MAX_IMAGE_MB * 1024 * 1024);
    setError(bad ? `“${bad.name}” không dùng được. Chỉ nhận PNG, JPG, GIF, WebP dưới ${MAX_IMAGE_MB} MB.` : "");
    const good = list.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_IMAGE_MB * 1024 * 1024);
    if (good.length) onChange([...files, ...good]);
  };

  useEffect(() => {
    const onPaste = (e) => {
      const pasted = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
      if (!pasted.length) return;
      e.preventDefault();
      add.current(pasted);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  return (
    <div className="picker">
      <label
        className={`drop ${over ? "over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add.current([...e.dataTransfer.files]); }}
      >
        <input
          type="file" multiple accept={IMAGE_TYPES.join(",")}
          onChange={(e) => { add.current([...e.target.files]); e.target.value = ""; }}
        />
        <span>Dán ảnh chụp bằng <b>Ctrl+V</b>, kéo thả, hoặc <u>chọn ảnh từ máy</u></span>
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      {files.length > 0 && (
        <ul className="thumbs">
          {files.map((f, i) => (
            <li key={urls[i]}>
              <img src={urls[i]} alt={f.name} />
              <button type="button" aria-label={`Bỏ ảnh ${f.name}`} onClick={() => onChange(files.filter((_, k) => k !== i))}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
