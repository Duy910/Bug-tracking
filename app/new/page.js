"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../App";
import OptionPicker from "../OptionPicker";
import { ImagePicker, Select, assignable } from "../ui";
import { backend } from "@/lib/backend";
import { byId, lastProject, optionsIn, switchProject } from "@/lib/config";

export default function NewBug() {
  const { options, members, refresh } = useApp();
  const router = useRouter();
  const [f, setF] = useState(() => {
    const projects = optionsIn(options, "project");
    // Chọn sẵn project đang xem trên bảng, hoặc project duy nhất. Các ô khác để trống, không bắt buộc.
    return { project: lastProject(options) || (projects.length === 1 ? projects[0].id : ""), platform: "", type: "", priority: "", assignee: "", description: "" };
  });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (value) => setF({ ...f, [key]: value });

  const setProject = (id) => setF({ ...f, ...switchProject(options, id, f) });

  async function submit(e) {
    e.preventDefault();
    const description = f.description.trim();
    if (!description) return setError("Hãy mô tả bug.");
    // Lựa chọn vừa bị xóa trong lúc đang điền thì ô đó đang hiện trống, nên coi như không chọn.
    const kept = (k) => (byId(options, f[k]) ? f[k] : null);
    if (!kept("project")) return setError("Hãy chọn project.");
    setBusy(true);
    setError("");
    try {
      const { id, warning } = await backend.create({
        project: f.project, platform: kept("platform"), type: kept("type"), priority: kept("priority"),
        description, assignee: f.assignee || null,
      }, files);
      await refresh();
      if (warning) sessionStorage.setItem("bt-warning", warning);
      router.push(`/bug?id=${id}`);
    } catch (err) {
      setError(`Chưa tạo được bug: ${err.message}`);
      setBusy(false);
    }
  }

  const scoped = { project: f.project, onProject: setProject, disabled: !f.project, empty: f.project ? "Không chọn" : "Chọn project trước" };
  return (
    <>
      <div className="page-head"><h1>Báo bug mới</h1></div>
      <form className="form panel" onSubmit={submit}>
        <div className="row">
          <OptionPicker category="project" label="Project (bắt buộc)" empty="Chọn project" required value={f.project}
            onChange={setProject} />
          <OptionPicker category="platform" label="Bug ở nền tảng nào?" {...scoped} value={f.project && f.platform} onChange={set("platform")} />
        </div>
        <label>
          Mô tả bug <span className="hint">Dòng đầu tiên sẽ là tiêu đề trên bảng.</span>
          <textarea required maxLength={10000} rows={7} value={f.description} onChange={(e) => set("description")(e.target.value)}
            placeholder={"Nút “Lên lịch” bị che khi cửa sổ hẹp\n\n1. Mở …\n2. Bấm …\n3. Thấy …"} />
        </label>
        <ImagePicker files={files} onChange={setFiles} />
        <div className="row">
          <OptionPicker category="type" {...scoped} value={f.project && f.type} onChange={set("type")} />
          <OptionPicker category="priority" {...scoped} value={f.project && f.priority} onChange={set("priority")} />
          <Select label="Người fix" empty="Chưa ai nhận" value={f.assignee} onChange={set("assignee")} options={assignable(members)} />
        </div>
        {error && <div className="error" role="alert">{error}</div>}
        <div><button className="btn primary" disabled={busy}>{busy ? "Đang gửi…" : "Báo bug"}</button></div>
      </form>
    </>
  );
}
