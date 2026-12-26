"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "./App";
import OptionPicker from "./OptionPicker";
import { Chips, Select, assignable, headline, nameOf } from "./ui";
import { CATEGORIES, STATUSES, byId } from "@/lib/config";

const NONE = "none";
const EMPTY = { project: "", platform: "", type: "", priority: "", assignee: "" };

export default function Board() {
  const { tickets, members, options } = useApp();
  const [f, setF] = useState(EMPTY);
  const set = (key) => (value) => setF({ ...f, [key]: value });

  const rank = (t) => byId(options, t.priority)?.sort ?? 0;
  const shown = tickets
    .filter((t) => CATEGORIES.every(({ id }) => !f[id] || t[id] === f[id]))
    .filter((t) => !f.assignee || (t.assignee || NONE) === f.assignee)
    .sort((a, b) => rank(a) - rank(b)); // tickets đã xếp mới nhất trước, sort giữ nguyên thứ tự đó

  return (
    <>
      <div className="page-head">
        <h1>Bảng bug</h1>
        <span className="who">{shown.length} / {tickets.length} bug</span>
      </div>
      <div className="filters">
        {CATEGORIES.map((c) => (
          <OptionPicker key={c.id} category={c.id} empty="Tất cả" value={f[c.id]} onChange={set(c.id)} />
        ))}
        <Select label="Người fix" empty="Tất cả" value={f.assignee} onChange={set("assignee")} options={[...assignable(members, f.assignee), { id: NONE, name: "Chưa ai nhận" }]} />
        <button className="btn ghost" onClick={() => setF(EMPTY)}>Bỏ lọc</button>
      </div>
      <div className="board">
        {STATUSES.map((s) => {
          const col = shown.filter((t) => t.status === s.id);
          return (
            <section className={`col st-${s.id}`} key={s.id}>
              <h2>{s.name} <span>{col.length}</span></h2>
              {col.length === 0 && <div className="empty">Không có bug</div>}
              {col.map((t) => (
                <Link key={t.id} href={`/bug?id=${t.id}`} className="card">
                  <span className="t">{headline(t)}</span>
                  <Chips t={t} />
                  <div className="meta">
                    <b>{t.assignee ? `${nameOf(members, t.assignee)} fix` : "Chưa ai nhận"}</b>
                    {t.imageCount > 0 && <span>· {t.imageCount} ảnh</span>}
                    {t.commentCount > 0 && <span>· {t.commentCount} bình luận</span>}
                  </div>
                </Link>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
