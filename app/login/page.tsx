"use client";
import { useEffect, useState } from "react";
import { assetPath, idLogin, localMode, session, signIn } from "../../lib/auth";
import { Brand, Lock } from "../../components/Brand";

export default function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (session()) location.replace(assetPath("/"));
  }, []);
  return (
    <>
      <header className="topbar">
        <Brand />
        <span className="secure">
          <Lock />
          Private workspace
        </span>
      </header>
      <main className="sign-in-page">
        <section className="sign-in-panel panel">
          <div className="login-box">
            <div className="lock-tile">
              <Lock />
            </div>
            <p className="eyebrow">Workspace access</p>
            <h1>Welcome back.</h1>
            <p className="intro">
              {localMode && !idLogin
                ? "Enter your passcode to open this dashboard."
                : "Sign in to your personal dashboard."}
            </p>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy) return;
                const fields = new FormData(event.currentTarget);
                setBusy(true);
                setError("");
                try {
                  await signIn(
                    String(fields.get("email") || "").trim(),
                    String(fields.get("password"))
                  );
                  location.replace(assetPath("/"));
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Sign-in failed.");
                  setBusy(false);
                }
              }}
            >
              {(!localMode || idLogin) && (
                <label>
                  {idLogin ? "Login ID" : "Email address"}
                  <input
                    name="email"
                    required
                    type={idLogin ? "text" : "email"}
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="username"
                    placeholder={idLogin ? "Enter your ID" : "you@example.com"}
                  />
                </label>
              )}
              <label>
                {localMode && !idLogin ? "Passcode" : "Password"}
                <span className="password-wrap">
                  <input
                    required
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder={
                      localMode && !idLogin
                        ? "Enter your passcode"
                        : "Enter your password"
                    }
                  />
                  <button
                    type="button"
                    className="eye"
                    aria-label={show ? "Hide password" : "Show password"}
                    aria-pressed={show}
                    onClick={() => setShow(!show)}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                      {show && <path d="m3 3 18 18" />}
                    </svg>
                  </button>
                </span>
              </label>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? "Signing in…"
                  : localMode
                  ? "Unlock dashboard"
                  : "Sign in"}
              </button>
            </form>
            <p className="auth-note">
              <Lock />
              {localMode
                ? "Convenience lock only. Anyone with browser access can read local data."
                : "Single-user access · Supabase Auth"}
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
