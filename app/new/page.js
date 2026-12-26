"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../App";
import OptionPicker from "../OptionPicker";
import { ImagePicker, Select, assignable } from "../ui";
import { backend } from "@/lib/backend";

export default function NewBug() {
  const { options, members, refresh } = useApp();
  const router = useRouter();
  const [f, setF] = useState(() => {
    const first = (category) => options.find((o) => o.category === category)?.id || "";
    // Nền tảng và ưu tiên để trống cho người báo tự chọn.
    return { project: first("project"), platform: "", type: first("type"), priority: "", assignee: "", description: "" };
  });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setF({ ...f, [key]: value });

  async function submit(e) {
    e.preventDefault();
    const description = f.description.trim();
    if (!description) return setError("Hãy mô tả bug.");
    // Lựa chọn có thể vừa bị xóa trong lúc đang điền.
    if (["project", "platform", "type", "priority"].some((k) => !options.some((o) => o.id === f[k]))) {
      return setError("Hãy chọn lại project, nền tảng, loại và ưu tiên.");
    }
    setBusy(true);
    setError("");
    try {
      const { id, warning } = await backend.create({ ...f, description, assignee: f.assignee || null }, files);
      await refresh();
      if (warning) sessionStorage.setItem("bt-warning", warning);
      router.push(`/bug?id=${id}`);
    } catch (err) {
      setError(`Chưa tạo được bug: ${err.message}`);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head"><h1>Báo bug mới</h1></div>
      <form className="form panel" onSubmit={submit}>
        <div className="row">
          <OptionPicker category="platform" label="Bug ở nền tảng nào?" empty="Chọn nền tảng" required value={f.platform} onChange={set("platform")} />
          <OptionPicker category="project" empty="Chọn project" required value={f.project} onChange={set("project")} />
        </div>
        <label>
          Mô tả bug <span className="hint">Dòng đầu tiên sẽ là tiêu đề trên bảng.</span>
          <textarea required maxLength={10000} rows={7} value={f.description} onChange={(e) => set("description")(e.target.value)}
            placeholder={"Nút “Lên lịch” bị che khi cửa sổ hẹp\n\n1. Mở …\n2. Bấm …\n3. Thấy …"} />
        </label>
        <ImagePicker files={files} onChange={setFiles} />
        <div className="row">
          <OptionPicker category="type" empty="Chọn loại" required value={f.type} onChange={set("type")} />
          <OptionPicker category="priority" empty="Chọn mức" required value={f.priority} onChange={set("priority")} />
          <Select label="Người fix" empty="Chưa ai nhận" value={f.assignee} onChange={set("assignee")} options={assignable(members)} />
        </div>
        {error && <div className="error" role="alert">{error}</div>}
        <div><button className="btn primary" disabled={busy}>{busy ? "Đang gửi…" : "Báo bug"}</button></div>
      </form>
    </>
  );
}
