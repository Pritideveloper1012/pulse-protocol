"use client";
import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { api, message } from "@/lib/api";
import { encryptVaultSecret } from "@/lib/crypto/vaultCrypto";
import { ErrorText, magic } from "../shared";
const presets = [
  ["Hackathon Live Demo (30s Pulse / 15s Grace)", 30, 15],
  ["Weekly (7d)", 604800, 86400],
  ["Monthly (30d)", 2592000, 86400],
] as const;
export type Saved = { label: string; value: string };
export function Create({
  close,
  save,
}: {
  close: () => void;
  save: (links: Saved[]) => void;
}) {
  const [ids, update] = useState([0]),
    [pulse, setPulse] = useState("604800"),
    [grace, setGrace] = useState("86400"),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      className="stack"
      autoComplete="off"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const field = (key: string) => String(form.get(key) || "");
        wait(true);
        fail("");
        try {
          const title = field("title").trim();
          const addresses = new Map<string, string>();
          const packets = [];
          if (!title) throw Error("Enter a title.");
          for (const id of ids) {
            const beneficiaryName = field("name" + id).trim(),
              beneficiaryEmail = field("email" + id)
                .trim()
                .toLowerCase();
            if (!beneficiaryName || !field("secret" + id).trim())
              throw Error("Enter a name and message for each recipient.");
            if (addresses.has(beneficiaryEmail))
              throw Error("Use one packet per email address in this protocol.");
            const { recipientKeyShare, ...encrypted } =
              await encryptVaultSecret(field("secret" + id));
            addresses.set(beneficiaryEmail, recipientKeyShare);
            packets.push({ beneficiaryEmail, beneficiaryName, ...encrypted });
          }
          const { protocol, rawCheckinToken } = await api.create({
            title,
            description: field("description"),
            heartbeatIntervalSeconds: Number(pulse),
            gracePeriodSeconds: Number(grace),
            packets,
          });
          const links = protocol.vaultPackets.map((p) => {
            const share = addresses.get(p.beneficiaryEmail);
            if (!share)
              throw Error(
                "Protocol saved, but an address could not be matched. Pause it immediately.",
              );
            return {
              label: p.beneficiaryName + " · " + p.beneficiaryEmail,
              value: location.origin + "/claim/" + p.id + "#" + share,
            };
          });
          save([
            ...links,
            {
              label: "Your private check-in link",
              value: magic(rawCheckinToken),
            },
          ]);
        } catch (e) {
          fail(message(e));
          wait(false);
        }
      }}
    >
      <div className="row">
        <h2>Create protocol</h2>
        <button
          aria-label="Close"
          type="button"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <fieldset disabled={busy} className="stack">
        <label>
          Protocol title
          <input
            required
            name="title"
            maxLength={200}
            placeholder="Family instructions"
          />
        </label>
        <label>
          Description · visible to the server
          <input name="description" maxLength={5000} />
        </label>
        <div className="flex flex-wrap gap-2">
          {presets.map(([label, p, g]) => (
            <button
              type="button"
              key={p}
              className={
                "btn small " +
                (Number(pulse) === p && Number(grace) === g ? "" : "ghost")
              }
              onClick={() => {
                setPulse(String(p));
                setGrace(String(g));
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <label>
            Pulse (seconds)
            <input
              type="number"
              required
              value={pulse}
              min={15}
              max={31536000}
              onChange={(e) => setPulse(e.target.value)}
            />
          </label>
          <label>
            Grace (seconds)
            <input
              type="number"
              required
              value={grace}
              min={5}
              max={2592000}
              onChange={(e) => setGrace(e.target.value)}
            />
          </label>
        </div>
        {ids.map((id, i) => (
          <section className="stack packet" key={id}>
            <div className="row">
              <div className="micro">Beneficiary {i + 1}</div>
              {ids.length > 1 && (
                <button
                  type="button"
                  aria-label="Remove beneficiary"
                  onClick={() => update(ids.filter((x) => x !== id))}
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                Name
                <input required name={"name" + id} maxLength={150} />
              </label>
              <label>
                Email
                <input
                  required
                  name={"email" + id}
                  maxLength={254}
                  type="email"
                />
              </label>
            </div>
            <label>
              Secret message or credentials
              <textarea
                name={"secret" + id}
                required
                spellCheck={false}
                autoComplete="off"
                maxLength={38384}
                rows={4}
                placeholder="Encrypted on this device"
              />
            </label>
          </section>
        ))}
        {ids.length < 10 && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => update([...ids, Math.max(...ids) + 1])}
          >
            <Plus size={17} />
            Add beneficiary
          </button>
        )}
        <p>
          Save each private link after creation. The recipient’s key share
          cannot be recovered later.
        </p>
        <ErrorText error={error} />
        <button className="btn">
          {busy ? "Securing packets…" : "Encrypt & create protocol"}
        </button>
      </fieldset>
    </form>
  );
}
