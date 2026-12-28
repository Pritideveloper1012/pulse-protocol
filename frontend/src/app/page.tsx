"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Activity,
  LockKeyhole,
  KeyRound,
  ShieldCheck,
  ChevronDown,
} from "lucide-react";
import { Header } from "./shared";
import { Orb } from "./orb";
const steps = [
  [
    LockKeyhole,
    "Encrypt your vault",
    "Choose a recipient and write a secret. Your browser encrypts it before upload.",
    "Each packet gets a unique key. Save the private link and send it to its recipient through a separate, trusted channel.",
  ],
  [
    Activity,
    "Keep your pulse",
    "Set a check-in schedule. One tap resets your timer and keeps the vault locked.",
    "After a missed pulse, a warning starts the grace period. Check in before the final deadline to keep your packets sealed.",
  ],
  [
    KeyRound,
    "Release on your terms",
    "If the grace period ends, recipients can unlock their packets with their private links.",
    "The service releases its key share. Only a browser with the matching private share can put the key back together.",
  ],
] as const;
export default function Home() {
  const [step, set] = useState<number | null>(null);
  return (
    <>
      <Header>
        <nav className="hidden md:flex gap-9">
          <a href="#protocol">How it works</a>
          <a href="#security">Security</a>
          <a href="/architecture">Architecture</a>
        </nav>
        <div className="flex items-center gap-6">
          <a className="hidden sm:block" href="/login">
            Sign in
          </a>
          <a className="btn small" href="/register">
            Register <ArrowUpRight size={17} />
          </a>
        </div>
      </Header>
      <main>
        <section className="hero">
          <div className="wrap heroGrid">
            <div className="copy">
              <div className="micro flex items-center gap-3">
                <i /> Zero-knowledge vault
              </div>
              <h1>
                Your secrets.
                <br />
                <span>Your terms.</span>
              </h1>
              <p>
                A digital dead man’s switch for the people you trust. Split-key
                encryption keeps your messages private until you miss a check-in
                and your grace period ends.
              </p>
              <div className="flex gap-3 flex-wrap">
                <a className="btn" href="/dashboard">
                  Launch Vault Dashboard <ArrowRight size={19} />
                </a>
                <a href="#protocol" className="btn ghost">
                  How it works <ChevronDown size={17} />
                </a>
              </div>
            </div>
            <Orb />
          </div>
        </section>
        <section className="wrap section" id="protocol">
          <div className="micro">01 / The protocol</div>
          <h2>How the 3-step protocol works</h2>
          <div className="grid md:grid-cols-3 gap-5">
            {steps.map(([Icon, title, desc, more], i) => (
              <button
                key={title}
                className="card step"
                aria-expanded={step === i}
                onClick={() => set(step === i ? null : i)}
              >
                <div className="flex items-center justify-between">
                  <div className="tile">
                    <Icon />
                  </div>
                  <span className="micro">0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{desc}</p>
                {step === i && <p className="more">{more}</p>}
                <span className="morelink">
                  {step === i ? "Close" : "Learn more"}{" "}
                  <ChevronDown size={15} />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section id="security" className="wrap section">
          <div className="micro flex gap-2">
            <ShieldCheck size={16} />
            02 / Security
          </div>
          <h2>One key, two shares.</h2>
          <p className="max-w-2xl">
            Your browser uses AES-256-GCM. The server holds one share and the
            recipient’s private link holds the other. Neither alone can open a
            message. Titles, names and emails are visible to the service, so
            keep sensitive details inside the encrypted message.
          </p>
          <a className="btn mt-6" href="/register">
            Create your vault <ArrowRight size={18} />
          </a>{" "}
          <a className="btn ghost mt-6" href="/architecture">
            Explore architecture
          </a>
        </section>
      </main>
    </>
  );
}
