"use client";
import { useState } from "react";
import {
  Monitor,
  Server,
  Database,
  Clock,
  Mail,
  KeyRound,
  ArrowDown,
  ArrowRight,
} from "lucide-react";
import { Header } from "../shared";
import { Timeline } from "../timeline";
const nodes = [
  [
    Monitor,
    "Owner browser",
    "Next.js · Vercel",
    "Your browser encrypts each message with AES-256-GCM. It sends ciphertext, an IV and one key share to the API. Share the private link directly with its recipient.",
  ],
  [
    Server,
    "Application API",
    "Express · Render",
    "The API checks the owner session and validates the packet. It accepts check-ins and checks release status before serving a claim.",
  ],
  [
    Database,
    "Vault storage",
    "PostgreSQL · Prisma",
    "The database stores encrypted packets, one share per packet, timing, contact details and audit entries. The title and description are visible to the service.",
  ],
  [
    Clock,
    "Heartbeat worker",
    "Scheduled checks",
    "The worker checks deadlines in PostgreSQL. If no check-in arrives by the end of grace, it marks the protocol triggered. A sleeping worker can delay release.",
  ],
  [
    Mail,
    "Notifications",
    "Resend",
    "The owner gets a check-in warning. After release, the recipient gets a claim URL without the private key fragment. Email delivery can fail independently of release.",
  ],
  [
    KeyRound,
    "Recipient browser",
    "Web Crypto",
    "After release the browser combines the saved private share with the share returned by the API and decrypts locally. Anyone holding the complete link can access the released packet.",
  ],
] as const;
export default function Architecture() {
  const [active, select] = useState(0);
  return (
    <>
      <Header>
        <a href="/create" className="btn small">
          Create protocol
        </a>
      </Header>
      <main className="wrap section stack">
        <div className="micro">System architecture / PulseProtocol</div>
        <h2>How a handoff works</h2>
        <p>
          Follow one packet from encryption to release. Select a component to
          see what it handles.
        </p>
        <section
          className="card stack"
          style={{
            backgroundImage: "radial-gradient(#20313b 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <div className="grid gap-3 md:grid-cols-3">
            {nodes.map(([Icon, name, platform], i) => (
              <div
                key={name}
                className={
                  "relative " +
                  [
                    "",
                    "",
                    "",
                    "md:col-start-3 md:row-start-2",
                    "md:col-start-2 md:row-start-2",
                    "md:col-start-1 md:row-start-2",
                  ][i]
                }
              >
                <button
                  aria-pressed={active === i}
                  onClick={() => select(i)}
                  className={
                    "w-full h-full rounded-xl border p-5 text-left " +
                    (active === i
                      ? "border-teal-300 bg-[#0c302e]"
                      : "border-slate-700 bg-[#091118] hover:border-teal-500")
                  }
                >
                  <div className="flex items-center justify-between accent">
                    <Icon size={22} />
                    <span className="font-mono text-xs">0{i + 1}</span>
                  </div>
                  <div className="mt-3 font-semibold">{name}</div>
                  <div className="text-sm text-slate-400">{platform}</div>
                </button>
                {i < 5 && (
                  <ArrowDown
                    size={16}
                    className={
                      "absolute left-1/2 -bottom-3.5 z-10 bg-[#091118] accent " +
                      (i === 2 ? "" : "md:hidden")
                    }
                  />
                )}
                {[0, 1, 3, 4].includes(i) && (
                  <ArrowRight
                    size={16}
                    className={
                      "absolute top-1/2 z-10 hidden bg-[#091118] accent md:block " +
                      (i < 2 ? "-right-3.5" : "-left-3.5 rotate-180")
                    }
                  />
                )}
              </div>
            ))}
          </div>
          <aside
            aria-live="polite"
            className="border-l-2 border-teal-300 bg-[#081219] p-4"
          >
            <div className="micro">{nodes[active][1]}</div>
            <p className="mt-2">{nodes[active][3]}</p>
          </aside>
          <div className="rounded-xl border border-dashed border-teal-700 bg-[#081219] p-4">
            <div className="accent">Owner → private link → recipient</div>
            <p>
              Send this link separately before release. The part after # stays
              in the browser during the claim request. Keep the owner check-in
              link private.
            </p>
          </div>
        </section>
        <h3>Example weekly schedule</h3>
        <Timeline pulse={604800} grace={86400} count={1} />
        <a className="btn self-start" href="/create">
          Create protocol <ArrowRight size={18} />
        </a>
      </main>
    </>
  );
}
