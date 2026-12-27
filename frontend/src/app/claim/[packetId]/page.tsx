"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { api, ApiError, message } from "@/lib/api";
import { decryptVaultSecret } from "@/lib/crypto/vaultCrypto";
import { Panel, ErrorText } from "../../shared";
type Packet = Awaited<ReturnType<typeof api.claim>>;
function open(p: Packet, key: string) {
  return decryptVaultSecret(
    p.encryptedPayload,
    p.iv,
    p.serverKeyShare,
    key.trim().split("#").pop() || "",
  );
}
export default function Claim() {
  const { packetId } = useParams<{ packetId: string }>();
  const [packet, set] = useState<Packet>(),
    [error, fail] = useState(""),
    [locked, lock] = useState(false),
    [secret, reveal] = useState<string>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const p = await api.claim(packetId);
        if (!active) return;
        set(p);
        if (location.hash) {
          wait(true);
          const result = await open(p, location.hash);
          if (active) reveal(result);
        }
      } catch (e) {
        if (active) {
          if (e instanceof ApiError && e.status === 403) lock(true);
          else fail(message(e));
        }
      } finally {
        if (active) wait(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [packetId]);
  return (
    <Panel>
      <div className="micro">Beneficiary vault</div>
      {locked ? (
        <>
          <LockKeyhole size={36} />
          <h2>Vault Still Locked — Protocol Not Triggered Yet</h2>
          <p>
            Keep your private link. Return after the release notification
            arrives.
          </p>
          <button className="btn ghost" onClick={() => location.reload()}>
            Check again
          </button>
        </>
      ) : packet ? (
        <>
          <h2>{packet.protocolTitle}</h2>
          <p>For {packet.beneficiaryName}</p>
          {secret !== undefined ? (
            <>
              <pre className="packet whitespace-pre-wrap">{secret}</pre>
              <button className="btn ghost" onClick={() => reveal(undefined)}>
                Hide message
              </button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                wait(true);
                fail("");
                const input = e.currentTarget.elements.namedItem(
                  "share",
                ) as HTMLInputElement;
                try {
                  reveal(await open(packet, input.value));
                } catch (e) {
                  fail(message(e));
                } finally {
                  wait(false);
                }
              }}
            >
              <label>
                Private key share
                <input
                  name="share"
                  type="password"
                  required
                  autoComplete="off"
                  placeholder="Paste #share or full private link"
                />
              </label>
              <p>Ask the owner for the original private link or the key share from your recovery kit. The notification email does not contain this share. Decryption happens in your browser.</p>
              <button className="btn" disabled={busy}>
                {busy ? "Decrypting…" : "Decrypt packet"}
              </button>
            </form>
          )}
        </>
      ) : (
        !error && <p>Checking vault…</p>
      )}
      <ErrorText error={error} />
    </Panel>
  );
}
