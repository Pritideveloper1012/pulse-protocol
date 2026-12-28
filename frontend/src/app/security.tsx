"use client";
import { useEffect, useState, useRef } from "react";
import { api, ApiError, message, sessionKey, type User } from "@/lib/api";
import { Panel, ErrorText } from "./shared";
import { PasswordField } from "./auth";
import { ShieldCheck, Mail, LogOut } from "lucide-react";
function clear() {
  localStorage.removeItem(sessionKey);
}
function signedOut() {
  clear();
  location.replace("/login");
}
function useLink() {
  const [key, set] = useState<string | null>(null);
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const token = location.hash.slice(1);
    history.replaceState(history.state, "", location.pathname);
    set(/^[a-f0-9]{64}$/.test(token) ? token : "");
  }, []);
  return key;
}
function useTask() {
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, note] = useState("");
  async function run(action: () => Promise<void>) {
    wait(true);
    fail("");
    note("");
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) signedOut();
      else fail(message(e));
    } finally {
      wait(false);
    }
  }
  return {
    busy,
    run,
    note,
    feedback: (
      <>
        <ErrorText error={error} />
        {notice && (
          <p role="status" className="accent">
            {notice}
          </p>
        )}
      </>
    ),
  };
}
function Done({ text }: { text: string }) {
  return (
    <>
      <ShieldCheck className="accent" size={36} />
      <h2>{text}</h2>
      <a className="btn" href="/login">
        Sign in
      </a>
    </>
  );
}
export function Forgot() {
  const { busy, run, note, feedback } = useTask();
  const [address, setAddress] = useState("");
  return (
    <Panel>
      <div className="micro">Account recovery</div>
      <h2>Forgot password?</h2>
      <p>
        Enter your account email. A password reset won’t recover lost
        beneficiary keys.
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const email = address.trim();
          run(async () => note((await api.forgot(email)).message));
        }}
      >
        <label>
          Email
          <input
            type="email"
            required
            autoComplete="email"
            name="email"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            readOnly={busy}
            maxLength={254}
          />
        </label>
        {feedback}
        <button className="btn" disabled={busy}>
          {busy ? "Connecting…" : "Send reset link"}
        </button>
      </form>
      {busy && (
        <p role="status">
          Connecting to account recovery. This can take up to 90 seconds if the
          server is waking up.
        </p>
      )}
      <a className="accent" href="/login">
        Back to sign in
      </a>
    </Panel>
  );
}
export function PasswordForm({ token }: { token?: string }) {
  const [current, old] = useState(""),
    [password, set] = useState(""),
    [confirm, repeat] = useState(""),
    [done, finish] = useState(false);
  const { busy, run, feedback } = useTask();
  const mismatch = !!confirm && confirm !== password;
  const valid =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password) &&
    new TextEncoder().encode(password).length <= 72;
  if (done) return <Done text="Password updated" />;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || password !== confirm) return;
        run(async () => {
          if (token) await api.resetPassword(token, password);
          else await api.changePassword(current, password);
          clear();
          old("");
          set("");
          repeat("");
          if (token) finish(true);
          else location.replace("/login");
        });
      }}
    >
      {!token && (
        <PasswordField
          id="current"
          label="Current password"
          register={false}
          value={current}
          onChange={old}
        />
      )}
      <PasswordField
        id="new"
        label="New password"
        register
        value={password}
        onChange={set}
      />
      <p className={valid ? "accent text-sm" : "text-sm"}>
        Use 8+ characters with uppercase, lowercase, a number and a symbol.
        Maximum 72 UTF-8 bytes.
      </p>
      <PasswordField
        id="confirmation"
        label="Confirm new password"
        register
        value={confirm}
        onChange={repeat}
        invalid={mismatch}
      />
      <div
        id="match-status"
        className={mismatch ? "error" : "accent"}
        aria-live="polite"
      >
        {confirm && (mismatch ? "Passwords do not match." : "Passwords match.")}
      </div>
      <p>Updating your password signs you out on every device.</p>
      {feedback}
      <button disabled={busy || !valid || password !== confirm} className="btn">
        {busy ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}
export function Reset() {
  const token = useLink();
  return (
    <Panel>
      <div className="micro">Account recovery</div>
      <h2>Reset password</h2>
      {token === null ? (
        <p>Reading link…</p>
      ) : token ? (
        <PasswordForm token={token} />
      ) : (
        <p>Open the complete link from your email.</p>
      )}
      <a className="accent" href="/forgot-password">
        Request another link
      </a>
    </Panel>
  );
}
export function Verify() {
  const token = useLink();
  const [done, finish] = useState(false),
    [signed, set] = useState(false);
  useEffect(() => set(!!localStorage.getItem(sessionKey)), []);
  const { busy, feedback, run } = useTask();
  return (
    <Panel>
      <div className="micro">Account security</div>
      <h2>{done ? "Email verified" : "Verify your email"}</h2>
      {done ? (
        <a className="btn" href="/account">
          Back to account
        </a>
      ) : !signed ? (
        <>
          <p>
            Sign in to the matching account, then reopen the original email link
            in this browser.
          </p>
          <a className="btn" href="/login">
            Sign in
          </a>
        </>
      ) : (
        <>
          <p>
            Confirm that this is the address you used to register. This link
            expires after one hour.
          </p>
          {feedback}
          {token ? (
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.verify(token);
                  finish(true);
                })
              }
            >
              Confirm email
            </button>
          ) : (
            <p>Open the complete verification link.</p>
          )}
          <a className="accent" href="/account">
            Request a new link in Account
          </a>
        </>
      )}
    </Panel>
  );
}
export function Account() {
  const [user, set] = useState<User>(),
    [error, fail] = useState("");
  const { busy, run, note, feedback } = useTask();
  useEffect(() => {
    const controller = new AbortController();
    api
      .me()
      .then((r) => set(r.user))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) signedOut();
        else fail(message(e));
      });
    window.addEventListener(
      "storage",
      (e) => {
        if (e.key === sessionKey || !e.key) location.reload();
      },
      { signal: controller.signal },
    );
    return () => controller.abort();
  }, []);
  return (
    <Panel>
      <div className="micro">Account security</div>
      <h2>Your account</h2>
      {!user ? (
        error ? (
          <ErrorText error={error} />
        ) : (
          <p>Loading profile…</p>
        )
      ) : (
        <>
          <section className="packet stack">
            <strong>{user.email}</strong>
            {user.emailVerifiedAt ? (
              <span className="accent flex gap-2">
                <ShieldCheck />
                Email verified
              </span>
            ) : (
              <>
                <p>Check your inbox and confirm your email in this browser.</p>
                <button
                  className="btn ghost"
                  disabled={busy}
                  onClick={() =>
                    run(async () => note((await api.resend()).message))
                  }
                >
                  <Mail size={18} />
                  Resend verification
                </button>
              </>
            )}
          </section>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              run(async () => {
                const r = await api.profile(name);
                set(r.user);
                note("Profile saved.");
              });
            }}
          >
            <label>
              Full name
              <input
                name="name"
                required
                maxLength={150}
                defaultValue={user.fullName}
                autoComplete="name"
              />
            </label>
            <button disabled={busy} className="btn">
              Save profile
            </button>
          </form>
          {feedback}
          <details>
            <summary>Change password</summary>
            <div className="mt-5">
              <PasswordForm />
            </div>
          </details>
          <details>
            <summary>Sign out on all devices</summary>
            <div className="stack mt-4">
              <p>
                This ends all account sessions including this one. Protocol
                timers and private check-in links stay active.
              </p>
              <button
                className="btn ghost"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.logoutAll();
                    signedOut();
                  })
                }
              >
                <LogOut size={18} />
                Confirm sign out everywhere
              </button>
            </div>
          </details>
        </>
      )}
    </Panel>
  );
}
