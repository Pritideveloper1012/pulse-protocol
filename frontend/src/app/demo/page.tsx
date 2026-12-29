"use client";
import { useState } from "react";
import {
  Activity,
  ArrowRight,
  FastForward,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Header } from "../shared";
import {
  encryptVaultSecret,
  decryptVaultSecret,
} from "@/lib/crypto/vaultCrypto";
const note =
  "Mira, the family photos are on the blue drive in my desk. Start with the folder called ‘Our first home’. Love, Dad.";
type Packet = Awaited<ReturnType<typeof encryptVaultSecret>>;
export default function Demo() {
  const [packet, setPacket] = useState<Packet>(),
    [stage, setStage] = useState(0),
    [busy, setBusy] = useState(false),
    [events, log] = useState<string[]>([]),
    [secret, reveal] = useState(""),
    [error, fail] = useState(""),
    [verified, verify] = useState(false);
  const released = stage === 2,
    warning = stage === 1;
  const color = released ? "#8abaff" : warning ? "#ffc975" : "#54f2ca";
  function record(text: string) {
    log((old) => [text, ...old].slice(0, 5));
  }
  async function start() {
    setBusy(true);
    fail("");
    try {
      const fresh = await encryptVaultSecret(note);
      setPacket(fresh);
      setStage(0);
      reveal("");
      verify(false);
      log(["Sample note encrypted with a fresh key."]);
    } catch {
      fail(
        "Encryption unavailable. Open this demo in a browser with Web Crypto support.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function unlock(tamper: boolean) {
    if (!packet || !released) return;
    setBusy(true);
    fail("");
    reveal("");
    const { encryptedPayload, iv, serverKeyShare, recipientKeyShare } = packet;
    const data = tamper
      ? (encryptedPayload.startsWith("A") ? "B" : "A") +
        encryptedPayload.slice(1)
      : encryptedPayload;
    try {
      const result = await decryptVaultSecret(
        data,
        iv,
        serverKeyShare,
        recipientKeyShare,
      );
      if (tamper) {
        fail("Unexpected result. Restart the demo.");
        return;
      }
      reveal(result);
      record("Both shares combined. Original note decrypted.");
    } catch {
      if (tamper) {
        verify(true);
        record("Modified copy rejected. Original packet intact.");
      } else fail("Could not open this packet. Restart the demo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header>
        <a className="accent text-sm" href="/architecture">
          Architecture ↗
        </a>
      </Header>
      <main className="wrap section stack">
        <div className="micro flex items-center gap-2">
          <Activity size={18} /> Interactive demo · No sign-in
        </div>
        <h2>What if you miss a check-in?</h2>
        <p className="max-w-3xl">
          Try both sides of a handoff with a sample family note. Encryption runs
          in your browser. The clock and server are simulated here, so both key
          shares stay on this device. No email is sent.
        </p>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card stack">
            <div className="flex justify-between items-center">
              <div className="micro">01 / Owner</div>
              {packet && (
                <button
                  disabled={busy}
                  className="flex items-center gap-2 text-sm"
                  onClick={start}
                >
                  <RotateCcw size={15} /> Restart
                </button>
              )}
            </div>
            <div className="mx-auto relative grid size-44 place-items-center">
              <svg
                className="absolute inset-0 -rotate-90"
                viewBox="0 0 180 180"
                aria-hidden="true"
              >
                <circle
                  cx="90"
                  cy="90"
                  r="83"
                  fill="none"
                  stroke="#21313b"
                  strokeWidth="6"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="83"
                  fill="none"
                  stroke={color}
                  strokeWidth="6"
                  strokeLinecap="round"
                  pathLength="45"
                  strokeDasharray="45"
                  strokeDashoffset={packet ? stage * 15 + (stage ? 15 : 0) : 45}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="text-center">
                <div className="font-mono text-4xl" style={{ color }}>
                  {released ? "00:00" : warning ? "00:15" : "00:45"}
                </div>
                <div className="text-sm text-slate-300">
                  {!packet
                    ? "Demo duration"
                    : released
                      ? "Released"
                      : "Until release"}
                </div>
              </div>
            </div>
            <div className="flex gap-1" aria-hidden="true">
              {["Active", "Grace", "Released"].map((s, i) => (
                <div
                  key={s}
                  className="flex-1 border-t-2 pt-2 text-sm"
                  style={{
                    borderColor: stage === i ? color : "#29404a",
                    color: stage === i ? color : "#9caebb",
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
            <p>
              {!packet
                ? "Start by sealing a sample note for Mira. Then jump forward without waiting."
                : released
                  ? "The grace period ended. The owner can no longer reset the timer."
                  : warning
                    ? "Warning issued. Check in to protect the note, or skip the final 15 seconds."
                    : "The clock moves only when you skip ahead. A missed check-in starts the grace period."}
            </p>
            {!packet ? (
              <button className="btn" disabled={busy} onClick={start}>
                Encrypt sample note <ArrowRight size={18} />
              </button>
            ) : !released ? (
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn"
                  onClick={() => {
                    record(
                      warning
                        ? "Grace expired. Server share released."
                        : "Check-in missed. 15 seconds of grace left.",
                    );
                    setStage(warning ? 2 : 1);
                  }}
                >
                  <FastForward size={17} />
                  Skip {warning ? 15 : 30} seconds
                </button>
                {warning && (
                  <button
                    className="btn ghost"
                    onClick={() => {
                      setStage(0);
                      record(
                        "Owner checked in. Release cancelled and timer reset.",
                      );
                    }}
                  >
                    I’m alive
                  </button>
                )}
              </div>
            ) : (
              <div className="accent">Now try the recipient controls.</div>
            )}
          </section>
          <section className="card stack min-w-0">
            <div className="micro">02 / Recipient · Mira</div>
            <div className="flex gap-3 items-center">
              {released ? (
                <LockKeyholeOpen className="accent" />
              ) : (
                <LockKeyhole />
              )}
              <h3>
                {secret
                  ? "Note unlocked"
                  : released
                    ? "Ready to unlock"
                    : "Vault locked"}
              </h3>
            </div>
            <div className="rounded-xl border border-slate-700 bg-[#060b10] p-4 text-sm">
              <div className="flex justify-between gap-3">
                Private link share{" "}
                <span className="accent">
                  {packet ? "Held by Mira" : "Pending"}
                </span>
              </div>
              <div className="mt-3 flex justify-between gap-3">
                Server share{" "}
                <span style={{ color }}>
                  {released ? "Released" : "Withheld"}
                </span>
              </div>
            </div>
            {packet ? (
              <details open>
                <summary className="text-sm">
                  Encrypted note · AES-256-GCM
                </summary>
                <div className="mt-2 break-all font-mono text-xs text-slate-400">
                  {packet.encryptedPayload}
                </div>
              </details>
            ) : (
              <p>
                One share alone cannot unlock the note. The second becomes
                available only after a missed check-in and the grace period.
              </p>
            )}
            {released && (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => unlock(false)}
                  >
                    Unlock original
                  </button>
                  <button
                    className="btn ghost"
                    disabled={busy}
                    onClick={() => unlock(true)}
                  >
                    Test a modified copy
                  </button>
                </div>
                {verified && (
                  <p className="flex gap-2 items-center">
                    <ShieldCheck className="accent shrink-0" />
                    AES-GCM rejected the altered copy.
                  </p>
                )}
                {secret && (
                  <blockquote className="border-l-2 border-teal-300 pl-4">
                    {secret}
                  </blockquote>
                )}
              </>
            )}
          </section>
        </div>
        {error && <p role="alert">{error}</p>}
        <div aria-live="polite">
          {events.length > 0 && (
            <section className="card stack">
              <div className="micro">Demo history · latest first</div>
              {events.map((e, i) => (
                <div key={i} className={i === 0 ? "accent" : "text-slate-400"}>
                  {e}
                </div>
              ))}
            </section>
          )}
        </div>
        <div className="flex gap-4 flex-wrap">
          <a href="/create" className="btn">
            Create a real protocol <ArrowRight size={18} />
          </a>
          <a href="/architecture" className="btn ghost">
            View architecture
          </a>
        </div>
      </main>
    </>
  );
}
