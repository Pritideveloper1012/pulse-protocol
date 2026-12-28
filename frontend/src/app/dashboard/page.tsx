"use client";
import { ShareTools, SavedShare, SaveReminder } from "./sharing";
import { useState, useEffect, useRef, useCallback } from "react";
import { api, ApiError, Protocol, message, sessionKey } from "@/lib/api";
import { Activity, Plus, Pause, Play, LogOut } from "lucide-react";
import { Create, Saved, type Replacement } from "./create";
import { Header, CopyLink, magic, ErrorText } from "../shared";
function clock(seconds: number) {
  const t = Math.max(0, Math.ceil(seconds));
  return (
    (t >= 86400 ? Math.floor(t / 86400) + "d " : "") +
    [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":")
  );
}
function Timers({ p }: { p: Protocol }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left =
    (Date.parse(p.lastCheckinAt) - now) / 1000 + p.heartbeatIntervalSeconds;
  return (
    <div className="grid sm:grid-cols-2 gap-5">
      {[left, left + p.gracePeriodSeconds].map((n, i) => (
        <div key={i}>
          <div className="micro">{i ? "Until release" : "Until warning"}</div>
          <div className="timer">
            {!i && p.status !== "ACTIVE" ? "Sent" : clock(n)}
          </div>
          {n <= 0 && (i || p.status === "ACTIVE") ? (
            <p>Waiting for server confirmation</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
function logout() {
  localStorage.removeItem(sessionKey);
  location.replace("/login");
}
export default function Dashboard() {
  const [verification, notify] = useState<string | null>(null);
  useEffect(() => {
    const v = sessionStorage.getItem("pulse.verify");
    if (v) {
      notify(v);
      sessionStorage.removeItem("pulse.verify");
    }
  }, []);
  const [items, set] = useState<Protocol[] | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [links, save] = useState<Saved[] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    seq = useRef(0),
    loading = useRef(false);
  const handle = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout();
    else fail(message(e));
  }, []);
  const refresh = useCallback(async () => {
    const n = ++seq.current;
    loading.current = true;
    try {
      const list = await api.list();
      if (n === seq.current) {
        set(list);
        fail("");
      }
    } catch (e) {
      if (n === seq.current) handle(e);
    } finally {
      if (n === seq.current) loading.current = false;
    }
  }, [handle]);
  useEffect(() => {
    refresh();
    const id = setInterval(() => {
      if (!document.hidden && !loading.current) refresh();
    }, 5000);
    const checkSession = () => {
      if (!localStorage.getItem(sessionKey)) {
        seq.current++;
        dialog.current?.close();
        save(null);
        set(null);
        location.replace("/login");
      }
    };
    window.addEventListener("storage", checkSession);
    window.addEventListener("pageshow", checkSession);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", checkSession);
      window.removeEventListener("pageshow", checkSession);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const [replacement, setReplacement] = useState<Replacement>();
  function openForm(defaults?: Replacement) {
    setReplacement(defaults);
    save([]);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    if (items && new URLSearchParams(location.search).get("create") === "1") {
      history.replaceState(history.state, "", "/dashboard");
      openForm();
    }
  }, [items]);
  function show(saved: Saved[]) {
    save(saved);
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
    refresh();
  }
  async function act(id: string, reset: boolean) {
    wait(true);
    try {
      if (reset) {
        const result = await api.reset(id);
        show([
          {
            label: "Your new check-in link",
            value: magic(result.rawCheckinToken),
          },
        ]);
      } else {
        await api.toggle(id);
        await refresh();
      }
    } catch (e) {
      handle(e);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Header>
        <div className="flex items-center gap-3">
          <a href="/account" className="accent">
            Account
          </a>
          <button className="flex gap-2" onClick={logout}>
            <LogOut size={18} aria-label="Sign out" />{" "}
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </Header>
      <main className="wrap section stack">
        <div className="row flex-wrap">
          <div className="micro">Vault dashboard</div>
          <a className="accent text-sm" href="/architecture">
            View architecture ↗
          </a>
        </div>
        <div className="row flex-wrap">
          <h2>Your protocols</h2>
          {items && (
            <button className="btn" disabled={busy} onClick={() => openForm()}>
              <Plus size={18} />
              Create protocol
            </button>
          )}
        </div>
        {verification && (
          <p role="status">
            {verification === "sent"
              ? "Check your email to verify your account."
              : "Verification email unavailable."}{" "}
            <a className="accent" href="/account">
              Manage verification
            </a>
          </p>
        )}
        <ErrorText error={error} />
        {!items && !error && <p>Opening your vault…</p>}
        {items?.length === 0 && (
          <section className="card stack text-center">
            <Activity className="accent mx-auto" size={44} />
            <h3>No protocols yet</h3>
            <p>
              Create your first protocol to set a check-in schedule and encrypt
              a message.
            </p>
          </section>
        )}
        {items?.map((p) => {
          const tested = p.vaultPackets.filter((b) => b.rehearsedAt).length;
          const score =
            (p.status === "ACTIVE" ? 50 : 0) +
            Math.round((50 * tested) / Math.max(1, p.vaultPackets.length));
          const paused = p.status === "PAUSED",
            done = p.status === "TRIGGERED";
          return (
            <article className="card stack" key={p.id}>
              <div className="row flex-wrap">
                <h3>{p.title}</h3>
                <span
                  className={"micro " + (p.status === "ACTIVE" ? "" : "amber")}
                >
                  {p.status.replaceAll("_", " ")}
                </span>
              </div>
              {p.description && <p>{p.description}</p>}
              {paused || done ? (
                <p>
                  {paused
                    ? "Timer paused. Resuming starts a full interval."
                    : "Release authorized. This protocol can no longer be reset."}
                </p>
              ) : (
                <Timers p={p} />
              )}
              {!done && (
                <div className="flex flex-wrap gap-3">
                  {!paused && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => act(p.id, true)}
                    >
                      <Activity size={19} />
                      I’m Alive / Reset Pulse
                    </button>
                  )}
                  <button
                    disabled={busy}
                    className="btn ghost"
                    onClick={() => act(p.id, false)}
                  >
                    {paused ? (
                      <>
                        <Play size={16} />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause size={16} />
                        Pause
                      </>
                    )}
                  </button>
                </div>
              )}
              {!done && (
                <details>
                  <summary>Handoff readiness · {score}%</summary>
                  <progress
                    className="w-full accent-teal-300"
                    value={score}
                    max={100}
                    aria-label="Handoff readiness"
                  />
                  <p>Active pulse · {p.status === "ACTIVE" ? 50 : 0}/50</p>
                  <p>
                    Private links tested · {tested} of {p.vaultPackets.length}{" "}
                    (up to 50 points)
                  </p>
                  <p>
                    Ask each recipient to open their saved private link and
                    select Practice unlock before release. A test confirms the
                    link works, but cannot verify who used it.
                  </p>
                  {p.vaultPackets.map((b) => (
                    <p key={b.id}>
                      {b.beneficiaryName} ·{" "}
                      {b.rehearsedAt
                        ? "Tested " + new Date(b.rehearsedAt).toLocaleString()
                        : b.rehearsal
                          ? "Awaiting practice"
                          : "Practice unavailable for this older packet"}
                    </p>
                  ))}
                </details>
              )}
              <details>
                <summary>Beneficiaries ({p.vaultPackets.length})</summary>
                {p.vaultPackets.map((b) => (
                  <div key={b.id}>
                    <SavedShare
                      id={b.id}
                      label={
                        b.beneficiaryName +
                        " · " +
                        b.beneficiaryEmail +
                        (b.isClaimed ? " · Retrieved" : "")
                      }
                      create={() =>
                        openForm({
                          title: p.title,
                          description: p.description,
                          heartbeatIntervalSeconds: p.heartbeatIntervalSeconds,
                          gracePeriodSeconds: p.gracePeriodSeconds,
                          beneficiaryName: b.beneficiaryName,
                          beneficiaryEmail: b.beneficiaryEmail,
                        })
                      }
                    />
                  </div>
                ))}
              </details>
              <details>
                <summary>Audit log</summary>
                {p.auditLogs.map((a) => (
                  <p className="event" key={a.id}>
                    {a.eventType.replaceAll("_", " ")} ·{" "}
                    {new Date(a.createdAt).toLocaleString()}
                  </p>
                ))}
              </details>
            </article>
          );
        })}
      </main>
      <dialog
        ref={dialog}
        className="card"
        onCancel={(e) => e.preventDefault()}
      >
        {links?.length ? (
          <section className="stack">
            <h2>
              {links.length > 1
                ? "Critical: Copy & Save Beneficiary Secret Links"
                : "Pulse reset"}
            </h2>
            {links.length > 1 && <SaveReminder />}
            <p>
              Keep your check-in link private. A reset or warning replaces it.
            </p>
            {links.map((link, index) =>
              index < links.length - 1 ? (
                <ShareTools key={link.value.split("#")[0]} {...link} />
              ) : (
                <CopyLink key={link.label} {...link} />
              ),
            )}
            <button
              className="btn"
              onClick={() => {
                dialog.current?.close();
                save(null);
              }}
            >
              I’ve saved the links
            </button>
          </section>
        ) : (
          links && (
            <Create
              replacement={replacement}
              close={() => {
                dialog.current?.close();
                save(null);
              }}
              save={show}
            />
          )
        )}
      </dialog>
    </>
  );
}
