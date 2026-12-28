const base = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/$/, "");
export const sessionKey = "pulse.session";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong.";
async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  privateRoute = false,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (privateRoute) {
    const jwt = localStorage.getItem(sessionKey);
    if (!jwt) throw new ApiError("Please sign in.", 401);
    headers.Authorization = "Bearer " + jwt;
  }
  const data = JSON.stringify(body);
  if (data) {
    headers["Content-Type"] = "application/json";
    if (new Blob([data]).size > 250 * 1024)
      throw Error(
        "Protocol exceeds 250 KB. Shorten messages or split into separate protocols.",
      );
  }
  // Retry only a read-only probe. A repeated POST could send a second email.
  const recovery = path === "auth/forgot-password";
  if (recovery) {
    if (!navigator.onLine)
      throw Error("You’re offline. Reconnect and try again.");
    let ready = false;
    for (let attempt = 0; attempt < 2 && !ready; attempt++) {
      try {
        const health = await fetch(base + "/health", {
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(45000),
        });
        ready = health.ok;
      } catch {
        /* A sleeping instance may drop the initial connection. */
      }
      if (!ready && !attempt)
        await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    if (!ready)
      throw Error(
        "The recovery service is unavailable. No request was sent. Please try again shortly.",
      );
  }
  let response: Response;
  try {
    response = await fetch(base + "/api/" + path, {
      headers,
      method,
      body: data,
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(path.startsWith("auth/") ? 90000 : 30000),
    });
  } catch (err) {
    if (recovery)
      throw Error(
        "We couldn’t confirm your request. Check your inbox and spam folder before trying again in a minute.",
      );
    if (err instanceof Error && err.name === "TimeoutError")
      throw Error("The server took too long to respond. Try again shortly.");
    throw Error(
      "Could not reach the API. Check your connection and refresh before retrying.",
    );
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    if (result?.fields?.includes("acceptedTerms"))
      throw Error("Please refresh this page and accept the latest terms.");
    if (recovery && response.status >= 500 && !result?.message)
      throw Error(
        "Recovery is temporarily unavailable. Try again in a minute.",
      );
    const fields = result?.fields?.filter(Boolean).join(", ");
    const reason =
      response.status === 429
        ? "Too many requests. Try again in 15 minutes."
        : result?.message || "Request failed";
    throw new ApiError(
      reason + (fields ? " — " + fields : ""),
      response.status,
    );
  }
  return result;
}
export type Preview = {
  title: string;
  status: "ACTIVE" | "WARNING_SENT" | "GRACE_PERIOD" | "TRIGGERED" | "PAUSED";
  lastCheckinAt: string;
  heartbeatIntervalSeconds: number;
};
export type Recipient = { beneficiaryName: string; beneficiaryEmail: string };
type Cipher = { encryptedPayload: string; iv: string; serverKeyShare: string };
type Payload = {
  title: string;
  description: string;
  heartbeatIntervalSeconds: number;
  gracePeriodSeconds: number;
  packets: (Recipient & Cipher & { rehearsal: string; proofHash: string })[];
};
export type Protocol = Preview & {
  id: string;
  description: string;
  gracePeriodSeconds: number;
  vaultPackets: (Recipient & {
    id: string;
    isClaimed: boolean;
    rehearsal?: string | null;
    rehearsedAt?: string | null;
  })[];
  auditLogs: { id: string; eventType: string; createdAt: string }[];
};
type Rotated = { rawCheckinToken: string };
export type User = {
  emailVerifiedAt: string | null;
  id: string;
  fullName: string;
  email: string;
};
const part = encodeURIComponent;
export const api = {
  auth: (
    mode: "register" | "login",
    input: {
      email: string;
      password: string;
      fullName?: string;
      acceptedTerms: "1.0";
    },
  ) =>
    request<{ token: string; user: User; verificationSent?: boolean }>(
      "auth/" + mode,
      "POST",
      input,
    ),
  me: () => request<{ user: User }>("auth/me", "GET", undefined, true),
  forgot: (email: string) =>
    request<{ message: string }>("auth/forgot-password", "POST", { email }),
  resetPassword: (token: string, password: string) =>
    request("auth/reset-password", "POST", { token, password }),
  changePassword: (currentPassword: string, password: string) =>
    request(
      "auth/change-password",
      "POST",
      { currentPassword, password },
      true,
    ),
  profile: (fullName: string) =>
    request<{ user: User }>("auth/profile", "POST", { fullName }, true),
  verify: (token: string) =>
    request("auth/verify-email", "POST", { token }, true),
  resend: () =>
    request<{ message: string }>(
      "auth/resend-verification",
      "POST",
      undefined,
      true,
    ),
  logoutAll: () => request("auth/logout-all", "POST", undefined, true),
  list: () => request<Protocol[]>("protocols", "GET", undefined, true),
  create: (body: Payload) =>
    request<Rotated & { protocol: Protocol }>("protocols", "POST", body, true),
  reset: (id: string) =>
    request<Rotated>(
      "protocols/" + part(id) + "/checkin",
      "POST",
      undefined,
      true,
    ),
  toggle: (id: string) =>
    request("protocols/" + part(id) + "/toggle-pause", "POST", undefined, true),
  preview: (token: string) => request<Preview>("checkin/" + part(token)),
  confirm: (token: string) =>
    request<Rotated>("checkin/" + part(token), "POST"),
  rehearse: (id: string) =>
    request<{ rehearsal: string }>("claim/" + part(id) + "/rehearsal"),
  confirmPractice: (id: string, proof: string) =>
    request("claim/" + part(id) + "/rehearsal", "POST", { proof }),
  claim: (id: string) =>
    request<
      Cipher & {
        id: string;
        beneficiaryName: string;
        protocolTitle: string;
        claimedAt: string;
      }
    >("claim/" + part(id)),
};
