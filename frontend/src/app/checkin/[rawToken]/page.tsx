"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, message, Preview } from "@/lib/api";
import { Panel, magic, CopyLink, ErrorText } from "../../shared";
export default function Checkin() {
  const { rawToken } = useParams<{ rawToken: string }>();
  const [preview, set] = useState<Preview>(),
    [error, fail] = useState(""),
    [link, save] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .preview(rawToken)
      .then((p) => {
        if (active) set(p);
      })
      .catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [rawToken]);
  return (
    <Panel>
      <div className="micro">Private check-in</div>
      {link ? (
        <>
          <h2>Pulse reset</h2>
          <p>
            Your previous link has expired. Save this replacement before
            leaving.
          </p>
          <CopyLink label="New backup link" value={link} />
        </>
      ) : preview ? (
        <>
          <h2>{preview.title}</h2>
          <div className="micro">{preview.status.replaceAll("_", " ")}</div>
          <p>
            Last check-in · {new Date(preview.lastCheckinAt).toLocaleString()}
          </p>
          {["PAUSED", "TRIGGERED"].includes(preview.status) ? (
            <p>This protocol cannot accept a check-in.</p>
          ) : (
            <button
              className="btn big"
              disabled={busy}
              onClick={async () => {
                wait(true);
                fail("");
                try {
                  save(magic((await api.confirm(rawToken)).rawCheckinToken));
                } catch (e) {
                  fail(message(e));
                } finally {
                  wait(false);
                }
              }}
            >
              {busy ? "Confirming…" : "Confirm I'm Alive (Reset Timer)"}
            </button>
          )}
        </>
      ) : (
        !error && <p>Checking link…</p>
      )}
      <ErrorText error={error} />
    </Panel>
  );
}
