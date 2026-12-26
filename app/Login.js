"use client";

import { useState } from "react";
import { backend, isDemo } from "@/lib/backend";
import { MIN_PASSWORD } from "@/lib/config";

export default function Login() {
  const [mode, setMode] = useState("in"); // in = đăng nhập, up = tạo tài khoản
  const [sentTo, setSentTo] = useState("");

  const go = (next) => { setMode(next); setSentTo(""); };
  return (
    <main className="login">
      <div className="box">
        <h1>Bug tracker</h1>
        <div className="tabs" role="group" aria-label="Tài khoản">
          <button type="button" aria-pressed={mode === "in"} onClick={() => go("in")}>Đăng nhập</button>
          <button type="button" aria-pressed={mode === "up"} onClick={() => go("up")}>Tạo tài khoản</button>
        </div>
        {sentTo ? <Sent email={sentTo} /> : mode === "up" ? <SignUp onDone={setSentTo} /> : isDemo ? <DemoSignIn /> : <SignIn />}
      </div>
    </main>
  );
}

function useSubmit(action) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await action(values);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return { error, busy, onSubmit };
}

function SignIn() {
  const { error, busy, onSubmit } = useSubmit((v) => backend.signIn(v.email.trim(), v.password));
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>Email<input id="email" name="email" type="email" autoComplete="username" required /></label>
      <label>Mật khẩu<input id="password" name="password" type="password" autoComplete="current-password" required /></label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  );
}

function SignUp({ onDone }) {
  const { error, busy, onSubmit } = useSubmit(async (v) => {
    const name = v.name.trim();
    const email = v.email.trim();
    if (!name) throw new Error("Hãy nhập tên của bạn.");
    if (v.password !== v.again) throw new Error("Hai lần nhập mật khẩu không giống nhau.");
    await backend.signUp({ name, email, password: v.password });
    onDone(email);
  });
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label>Email <span className="hint">Dùng để đăng nhập. Phải là email thật để nhận mail xác nhận.</span>
        <input id="new-email" name="email" type="email" autoComplete="email" required />
      </label>
      <label>Tên <span className="hint">Tên này hiện cạnh bug bạn báo và fix.</span>
        <input id="new-name" name="name" autoComplete="name" maxLength={60} required />
      </label>
      <label>Mật khẩu <span className="hint">Ít nhất {MIN_PASSWORD} ký tự.</span>
        <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
      </label>
      <label>Nhập lại mật khẩu
        <input id="new-again" name="again" type="password" autoComplete="new-password" required />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn primary" disabled={busy}>{busy ? "Đang tạo…" : "Tạo tài khoản"}</button>
    </form>
  );
}

function Sent({ email }) {
  if (isDemo) return <p role="status">Bản demo không gửi mail. Tài khoản đang chờ duyệt: vào với tên Duy (admin) để duyệt ở mục Thành viên.</p>;
  return (
    <p role="status">
      Mở hộp thư <b>{email}</b> và bấm link xác nhận (xem cả mục Spam). Sau đó admin sẽ duyệt tài khoản của bạn.
      Nếu email này đã có tài khoản, bạn sẽ không nhận được mail mới, hãy đăng nhập.
    </p>
  );
}

function DemoSignIn() {
  return (
    <div className="stack">
      <p>Bản demo không cần mật khẩu. Mở 2 tab với 2 người khác nhau để thử cập nhật trực tiếp.</p>
      {backend.demoMembers().map((m) => (
        <button key={m.id} className="btn" onClick={() => backend.signIn(m.id)}>
          Vào với tên {m.name} {m.is_admin ? "(admin)" : m.status === "pending" ? "(chờ duyệt)" : ""}
        </button>
      ))}
    </div>
  );
}
