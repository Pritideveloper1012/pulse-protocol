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
          <a className="btn small shrink-0 whitespace-nowrap" href="/dashboard">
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
export function CopyLink({
  label,
  value,
  copyLabel = "Copy",
}: {
  label: string;
  value: string;
  copyLabel?: string;
}) {
  const [text, set] = useState(copyLabel);
  return (
    <div className="stack tight">
      <strong>{label}</strong>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          aria-label={label}
          readOnly
          onFocus={(e) => e.target.select()}
          value={value}
        />
        <button
          type="button"
          className="btn small shrink-0 whitespace-nowrap"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              set("Copied");
              setTimeout(() => set(copyLabel), 2200);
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
