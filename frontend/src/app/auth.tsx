"use client";
import { useState } from "react";
import { api, message, sessionKey } from "@/lib/api";
import { Panel, ErrorText } from "./shared";
export default function Auth({ register = false }: { register?: boolean }) {
  const [password, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const checks = [
    ["8+ characters", password.length >= 8],
    ["Uppercase", /[A-Z]/.test(password)],
    ["Lowercase", /[a-z]/.test(password)],
    ["Number", /\d/.test(password)],
    ["Symbol", /[^A-Za-z0-9\s]/.test(password)],
  ] as const;
  return (
    <Panel>
      <div className="micro">Vault access</div>
      <h2>{register ? "Create your account" : "Welcome back"}</h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          wait(true);
          fail("");
          try {
            if (register && checks.some(([, ok]) => !ok))
              throw Error("Meet all five password requirements.");
            if (new TextEncoder().encode(password).length > 72)
              throw Error("Password exceeds 72 bytes.");
            const { token } = await api.auth(register ? "register" : "login", {
              email: String(data.get("email")),
              password,
              ...(register
                ? { fullName: String(data.get("name")).trim() }
                : {}),
            });
            localStorage.setItem(sessionKey, token);
            location.replace("/dashboard");
          } catch (e) {
            fail(message(e));
            wait(false);
          }
        }}
      >
        {register && (
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={150}
              pattern=".*\S.*"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            maxLength={254}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => set(e.target.value)}
            minLength={8}
            maxLength={72}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {register && (
          <div className="flex flex-wrap gap-2 text-xs">
            {checks.map(([name, ok]) => (
              <span key={name} className={ok ? "accent" : ""}>
                {ok ? "✓" : "○"} {name}
              </span>
            ))}
          </div>
        )}
        <ErrorText error={error} />
        <button className="btn" disabled={busy}>
          {busy ? "Please wait…" : register ? "Register" : "Sign in"}
        </button>
      </form>
      <p>
        {register ? "Already registered?" : "New to PulseProtocol?"}{" "}
        <a className="accent" href={register ? "/login" : "/register"}>
          {register ? "Sign in" : "Register"}
        </a>
      </p>
    </Panel>
  );
}
