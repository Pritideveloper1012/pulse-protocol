"use client";
import { Activity, ArrowUpRight, Check, Copy, ShieldCheck } from "lucide-react";
import { useState } from "react";
export function Brand() {
  return (
    <a className="brand" href="/">
      <Activity size={35} strokeWidth={2.6} />
      PulseProtocol
    </a>
  );
}
export function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header>
      <div className="wrap flex items-center justify-between gap-4">
        <Brand />
        {children || (
          <a className="btn small" href="/dashboard">
            Dashboard <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </header>
  );
}
export function Panel({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="wrap narrow">
        <section className="card stack">{children}</section>
        <p className="assure">
          <ShieldCheck size={16} />
          Browser-side encryption · AES-256-GCM
        </p>
      </main>
    </>
  );
}
export function CopyLink({ label, value }: { label: string; value: string }) {
  const [text, set] = useState("Copy");
  return (
    <div className="stack tight">
      <strong>{label}</strong>
      <div className="flex gap-2">
        <input
          aria-label={label}
          readOnly
          onFocus={(e) => e.target.select()}
          value={value}
        />
        <button
          type="button"
          className="btn small"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              set("Copied");
              setTimeout(() => set("Copy"), 2200);
            } catch {
              set("Select manually");
            }
          }}
        >
          {text === "Copied" ? <Check size={16} /> : <Copy size={16} />}
          {text}
        </button>
      </div>
    </div>
  );
}
export const magic = (raw: string) => location.origin + "/checkin/" + raw;
export function ErrorText({ error }: { error: string }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}
