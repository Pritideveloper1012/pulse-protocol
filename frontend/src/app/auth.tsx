"use client";
import { useState } from "react";
import { api, message, sessionKey } from "@/lib/api";
import { Panel, ErrorText } from "./shared";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({
  id,
  label,
  value,
  onChange,
  register,
  invalid,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  register: boolean;
  invalid?: boolean;
}) {
  const [visible, toggle] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const action = (visible ? "Hide " : "Show ") + label.toLowerCase();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="relative mt-2">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={8}
          maxLength={72}
          autoComplete={register ? "new-password" : "current-password"}
          spellCheck={false}
          autoCapitalize="none"
          aria-invalid={invalid}
          aria-describedby={id === "confirmation" ? "match-status" : undefined}
          style={{ paddingRight: 52 }}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-lg text-slate-400 hover:text-teal-300"
          aria-label={action}
          title={action}
          aria-controls={id}
          onClick={() => toggle((v) => !v)}
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function Auth({ register = false }: { register?: boolean }) {
  const [termsWarning, warn] = useState(false);
  const [accepted, accept] = useState(false);
  const [password, set] = useState(""),
    [confirmation, confirmPassword] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const mismatch = register && password !== confirmation;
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
          if (!accepted || mismatch) return;
          const data = new FormData(e.currentTarget);
          wait(true);
          fail("");
          try {
            if (register && checks.some(([, ok]) => !ok))
              throw Error("Meet all five password requirements.");
            if (new TextEncoder().encode(password).length > 72)
              throw Error("Password exceeds 72 bytes.");
            const { token, verificationSent } = await api.auth(
              register ? "register" : "login",
              {
                email: String(data.get("email")),
                acceptedTerms: "1.0",
                password,
                ...(register
                  ? { fullName: String(data.get("name")).trim() }
                  : {}),
              },
            );
            localStorage.setItem(sessionKey, token);
            if (register)
              sessionStorage.setItem(
                "pulse.verify",
                verificationSent ? "sent" : "pending",
              );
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
        <PasswordField
          id="password"
          label="Password"
          register={register}
          value={password}
          onChange={set}
        />
        {register && (
          <div className="flex flex-wrap gap-2 text-xs">
            {checks.map(([name, ok]) => (
              <span key={name} className={ok ? "accent" : ""}>
                {ok ? "✓" : "○"} {name}
              </span>
            ))}
          </div>
        )}
        {register && (
          <div>
            <PasswordField
              id="confirmation"
              label="Confirm password"
              register
              value={confirmation}
              onChange={confirmPassword}
              invalid={!!confirmation && mismatch}
            />
            <div
              id="match-status"
              aria-live="polite"
              className={mismatch ? "error text-sm" : "accent text-sm"}
            >
              {confirmation &&
                (mismatch ? "Passwords do not match." : "Passwords match.")}
            </div>
          </div>
        )}
        {!register && (
          <a className="accent" href="/forgot-password">
            Forgot password?
          </a>
        )}
        <div className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            id="terms"
            required
            checked={accepted}
            aria-invalid={termsWarning}
            aria-describedby={
              accepted ? undefined : termsWarning ? "terms-warning" : "terms-hint"
            }
            onInvalid={(e) => {
              e.preventDefault();
              warn(true);
              e.currentTarget.focus();
            }}
            onChange={(e) => {
              accept(e.target.checked);
              warn(false);
            }}
            style={{
              width: 19,
              height: 19,
              flexShrink: 0,
              marginTop: 2,
              accentColor: "var(--mint)",
            }}
          />
          <div>
            <label htmlFor="terms" className="cursor-pointer">
              I agree to the Terms &amp; Conditions.
            </label>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <a
                className="accent underline underline-offset-4"
                href="/PulseProtocol-Terms-v1.pdf"
                target="_blank"
                rel="noopener noreferrer"
              >
                Read terms (PDF)
              </a>
              <a
                href="/PulseProtocol-Terms-v1.pdf"
                download
                className="accent underline underline-offset-4"
              >
                Download
              </a>
            </div>
          </div>
        </div>
        {!accepted && !termsWarning && (
          <div id="terms-hint" className="text-sm text-slate-300">
            Tick the box above to accept the Terms &amp; Conditions and{" "}
            {register ? "create your account" : "sign in"}.
          </div>
        )}
        {termsWarning && (
          <div id="terms-warning" role="alert" className="text-sm text-red-300">
            Please tick the box to accept the Terms &amp; Conditions before you{" "}
            {register ? "create an account" : "sign in"}.
          </div>
        )}
        <ErrorText error={error} />
        <button
          className="btn"
          type="submit"
          disabled={busy}
          aria-busy={busy}
          onClick={(event) => {
            if (accepted) return;
            event.preventDefault();
            warn(true);
            event.currentTarget.form?.querySelector<HTMLInputElement>("#terms")?.focus();
          }}
        >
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
