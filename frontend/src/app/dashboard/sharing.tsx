"use client";
import { useEffect, useState } from "react";
import { Download, KeyRound, QrCode, MessageCircle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { CopyLink } from "../shared";
import type { Saved } from "./create";

function download(name: string, text: string) {
  const file = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = file;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(file), 30000);
}

export function ShareTools({ label, value }: Saved) {
  const [qr, toggle] = useState(false),
    [help, setHelp] = useState("");
  const [base, key] = value.split("#");
  const id = base.split("/").pop();
  const kit = [
    "PulseProtocol | Beneficiary recovery kit",
    "Packet " + id,
    "",
    "Keep this file private. Anyone with this link can read the message after release.",
    "Save it in a secure location. Do not forward it.",
    "",
    "After release, open this complete link:",
    value,
    "",
    "Alternatively, open the matching notification email and paste this private share into the claim page:",
    key,
    "",
    "Before release the vault will stay locked. No owner sign-in is needed.",
  ].join("\n");
  async function share() {
    setHelp("");
    if (navigator.share) {
      try {
        await navigator.share({
          text:
            "Save this private PulseProtocol link. Open it after release and do not forward it.\n" +
            value,
        });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(value);
      setHelp(
        "Link copied. Open WhatsApp, select the correct recipient, paste and send.",
      );
    } catch {
      setHelp(
        "Select the full link above and copy it manually, then paste it in a private WhatsApp chat.",
      );
    }
  }
  return (
    <section className="packet stack">
      <CopyLink label={label} value={value} copyLabel="Copy secret link" />
      <div className="grid sm:grid-cols-2 gap-2">
        <button type="button" className="btn small ghost" onClick={share}>
          <MessageCircle size={17} />
          Share via WhatsApp
        </button>
        <button
          type="button"
          className="btn small ghost"
          aria-expanded={qr}
          onClick={() => toggle(!qr)}
        >
          <QrCode size={17} />
          {qr ? "Hide QR code" : "Show QR code"}
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => download("pulse-key-" + id + ".txt", key)}
        >
          <KeyRound size={17} />
          Download private key share
        </button>
        <button
          type="button"
          className="btn small ghost"
          onClick={() => download("pulse-kit-" + id + ".txt", kit)}
        >
          <Download size={17} />
          Download recovery kit
        </button>
      </div>
      {help && (
        <p role="status">
          {help}{" "}
          <a
            className="accent"
            href="https://web.whatsapp.com/"
            target="_blank"
            rel="noreferrer"
          >
            Open WhatsApp Web
          </a>
        </p>
      )}
      {qr && (
        <div className="stack items-center">
          <QRCodeSVG
            value={value}
            size={248}
            marginSize={4}
            style={{ maxWidth: "100%", height: "auto" }}
            title="Private beneficiary link"
          />
          <p>
            Only this recipient should scan the code. It contains the full
            private link.
          </p>
        </div>
      )}
      <p className="text-sm">
        Choose WhatsApp in the share menu and verify the recipient. Downloads
        are unencrypted. The kit includes the complete link and instructions.
      </p>
    </section>
  );
}

export function SavedShare({
  id,
  label,
  create,
}: {
  id: string;
  label: string;
  create: () => void;
}) {
  const [link, set] = useState(""),
    [error, fail] = useState("");
  return (
    <details
      className="mt-3"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          set("");
          fail("");
        }
      }}
    >
      <summary>Share a saved link · {label}</summary>
      <div className="stack mt-4">
        {link ? (
          <ShareTools label={label} value={link} />
        ) : (
          <form
            className="stack"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(
                new FormData(e.currentTarget).get("link"),
              ).trim();
              const base = location.origin + "/claim/" + id + "#";
              if (
                !value.startsWith(base) ||
                !/^[-_a-zA-Z0-9]{43}$/.test(value.slice(base.length))
              ) {
                fail(
                  "Use the complete private link for this recipient, including the # share.",
                );
                return;
              }
              set(value);
            }}
          >
            <label>
              Saved private link
              <input
                type="password"
                required
                name="link"
                autoComplete="off"
                placeholder="Paste the complete link from the recovery kit"
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn ghost">Show sharing options</button>
          </form>
        )}
        <p>
          Lost the link? Check your downloads and private messages. Without the
          original share, this packet cannot be recovered. Create a separate
          protocol and enter the message again. The old protocol stays
          unchanged.
        </p>
        <button className="btn small ghost" onClick={create}>
          Create replacement protocol
        </button>
      </div>
    </details>
  );
}

export function SaveReminder() {
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return (
    <p>
      Share each link privately now, before the timer expires. The recipient can
      save it now and unlock it after release. The notification email omits the
      key. Save a recovery kit for each person before closing.
    </p>
  );
}
