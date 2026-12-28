import { env } from "../config/env";
import { origin } from "../core";
export async function notify(
  kind: "checkin" | "claim",
  to: string,
  value: string,
) {
  const link = origin + "/" + kind + "/" + value;
  const warning = kind === "checkin";
  const subject = warning
    ? "PulseProtocol: check in now"
    : "PulseProtocol: your packet is available";
  const text =
    subject +
    "\n" +
    link +
    (warning
      ? ""
      : "\nUse the private share provided separately by the owner.");
  const display =
    env.NODE_ENV === "development" && env.DEMO_LINKS
      ? link
      : origin + "/" + kind + "/[redacted]";
  const bar = "=".repeat(display.length + 4);
  console.log([bar, "| " + subject, "| " + display, bar].join("\n"));
  await sendEmail(kind, to, subject, text);
}
export async function sendEmail(
  kind: string,
  to: string,
  subject: string,
  text: string,
) {
  if (!env.RESEND_API_KEY) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: [to],
        subject,
        text,
      }),
    });
    if (!response.ok)
      console.error("Resend rejected notification", kind, response.status);
    return response.ok;
  } catch {
    console.error("Resend delivery failed", kind);
    return false;
  }
}
