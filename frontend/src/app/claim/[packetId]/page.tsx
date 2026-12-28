"use client";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { api, ApiError, message, sessionKey } from "@/lib/api";
import { practiceUnlock, decryptVaultSecret } from "@/lib/crypto/vaultCrypto";
import { ErrorText } from "../../shared";
type Packet = Awaited<ReturnType<typeof api.claim>>;
function stripFragment() {
  if (location.hash)
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
}
export default function Claim() {
  const { packetId } = useParams<{ packetId: string }>();
  return <Vault key={packetId} packetId={packetId} />;
}
function Vault({ packetId }: { packetId: string }) {
  const [packet, set] = useState<Packet>(),
    [secret, reveal] = useState<string>(),
    [busy, wait] = useState(false),
    [closed, close] = useState(false),
    [locked, lock] = useState(false),
    [error, fail] = useState(""),
    [signedIn, session] = useState(false),
    [notice, inform] = useState("");
  const input = useRef<HTMLInputElement>(null),
    generation = useRef(0),
    disposed = useRef(false);
  const hide = useCallback(() => {
    generation.current++;
    if (input.current) input.current.value = "";
    stripFragment();
    reveal(undefined);
    wait(false);
    fail("");
    inform("Vault locked. Enter the private share again to read the message.");
  }, []);
  const unlock = useCallback(async (p: Packet, key: string) => {
    const attempt = ++generation.current;
    wait(true);
    fail("");
    inform("");
    try {
      const result = await decryptVaultSecret(
        p.encryptedPayload,
        p.iv,
        p.serverKeyShare,
        key.trim().split("#").pop() || "",
      );
      if (
        attempt === generation.current &&
        !document.hidden &&
        !disposed.current
      )
        reveal(result);
    } catch (e) {
      if (attempt === generation.current) fail(message(e));
    } finally {
      if (attempt === generation.current) wait(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    const version = generation.current;
    const sync = () => {
      try {
        session(!!localStorage.getItem(sessionKey));
      } catch {
        session(false);
      }
    };
    sync();
    window.addEventListener("storage", sync);
    const visibility = () => {
      if (document.hidden && !disposed.current) hide();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("keydown", escape);
    api
      .claim(packetId)
      .then((p) => {
        if (!active || disposed.current) return;
        set(p);
        if (
          location.hash &&
          generation.current === version &&
          !document.hidden
        ) {
          const key = location.hash;
          stripFragment();
          void unlock(p, key);
        }
      })
      .catch((e) => {
        if (!active || disposed.current) return;
        if (e instanceof ApiError && e.status === 403) lock(true);
        else fail(message(e));
      });
    return () => {
      active = false;
      generation.current++;
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("keydown", escape);
    };
  }, [packetId, hide, unlock]);
  useEffect(() => {
    if (secret === undefined) return;
    let timer: number;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(hide, 60000);
    };
    const events = ["pointerdown", "keydown", "scroll", "wheel"];
    reset();
    events.forEach((e) => window.addEventListener(e, reset, true));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset, true));
    };
  }, [secret, hide]);
  function finish() {
    disposed.current = true;
    hide();
    set(undefined);
    close(true);
  }
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between gap-2">
          <span className="brand">
            <Activity size={32} />
            PulseProtocol
          </span>
          {!closed && (
            <button className="btn small ghost" onClick={finish}>
              <X size={16} />
              Close vault
            </button>
          )}
        </div>
      </header>
      <main className="wrap narrow">
        <section className="card stack">
          <div className="micro">Beneficiary vault</div>
          {signedIn && (
            <aside className="packet stack tight">
              <p className="text-sm">
                An account is signed in on this browser. Closing this vault
                leaves that account signed in. Before sharing this device, save
                any unsaved links in other tabs and sign out.
              </p>
              <button
                className="btn ghost small"
                onClick={() => {
                  localStorage.removeItem(sessionKey);
                  session(false);
                }}
              >
                Sign out on this browser
              </button>
            </aside>
          )}
          {closed ? (
            <>
              <LockKeyhole className="accent" />
              <h2>Vault closed</h2>
              <p>
                You can close this tab. Keep your original private link safe for
                future access.
              </p>
            </>
          ) : locked ? (
            <>
              <LockKeyhole size={36} />
              <h2>Vault Still Locked — Protocol Not Triggered Yet</h2>
              <p>
                Keep your private link. Return after the release notification
                arrives.
              </p>

              <p>
                Practice with a test packet. The owner will see when this link
                was tested. Your message stays locked.
              </p>
              <button
                className="btn"
                disabled={busy}
                onClick={async () => {
                  const share = location.hash.slice(1);
                  if (!share) {
                    fail(
                      "Open the complete private link from the owner, including the # part, to practice.",
                    );
                    return;
                  }
                  wait(true);
                  fail("");
                  inform("");
                  try {
                    const { rehearsal } = await api.rehearse(packetId);
                    const proof = await practiceUnlock(rehearsal, share);
                    await api.confirmPractice(packetId, proof);
                    inform(
                      "Practice packet unlocked. Keep your private link for release.",
                    );
                  } catch (e) {
                    fail(message(e));
                  } finally {
                    wait(false);
                  }
                }}
              >
                {busy ? "Testing..." : "Practice unlock"}
              </button>
              {notice && <p role="status">{notice}</p>}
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
                  <p className="text-sm">
                    This message hides after 60 seconds of inactivity or when
                    you switch tabs. Press Esc to hide it now.
                  </p>
                  <pre className="packet whitespace-pre-wrap">{secret}</pre>
                  <button className="btn ghost" onClick={hide}>
                    Hide message
                  </button>
                </>
              ) : busy ? (
                <p role="status">Decrypting…</p>
              ) : (
                <form
                  className="stack"
                  autoComplete="off"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const field = input.current;
                    if (!field) return;
                    const key = field.value;
                    field.value = "";
                    void unlock(packet, key);
                  }}
                >
                  {notice && <p role="status">{notice}</p>}
                  <label>
                    Private key share
                    <input
                      ref={input}
                      name="share"
                      type="password"
                      required
                      autoComplete="off"
                      placeholder="Paste #share or full private link"
                    />
                  </label>
                  <p>
                    Use the private link from the owner or the share in your
                    recovery kit. The notification email omits the key.
                  </p>
                  <button className="btn">Decrypt packet</button>
                </form>
              )}
            </>
          ) : (
            !error && <p>Checking vault…</p>
          )}
          <ErrorText error={error} />
        </section>
        <p className="assure">
          <ShieldCheck size={16} />
          Browser-side decryption · AES-256-GCM
        </p>
      </main>
    </>
  );
}
