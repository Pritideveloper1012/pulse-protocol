# PulseProtocol backend

From the monorepo root use Node 24, npm ci, npm run build -w backend and npm start -w backend. For local development use npm run dev -w backend. Preserve backend/.env. The existing migration is unchanged.

Set ENABLE_EMBEDDED_WORKER=true for a single-process demo or leave it false and run npm run worker -w backend separately after build. Set HEARTBEAT_CRON="*/5 * * * * *" for five-second polling. The first warning invalidates the original check-in link. Deadlines are measured from the last check-in. After prolonged downtime both phases can run in one tick. Sleeping web services cannot guarantee timely checks.

Set FRONTEND_ORIGIN to the browser app origin. RESEND_API_KEY is optional. Supply RESEND_FROM with a verified sender for real recipients. Links are redacted by default. For disposable demos only, NODE_ENV=development and DEMO_LINKS=true print complete links. Anyone with log access can use them. With no Resend key and redacted links, warning links cannot be retrieved. Delivery is best effort with no retry queue. A dispatch event records the committed transition, not confirmed email delivery.

## HTTP contract

Send JSON. Authenticated calls use Authorization Bearer with the returned token. GET /health checks process liveness.

- POST /api/auth/register accepts email, fullName and password (8 or more characters, up to 72 UTF-8 bytes, uppercase, lowercase, digit and special character at registration). POST /api/auth/login accepts email and password. Both return {user, token}. GET /api/auth/me returns {user}.
- POST /api/protocols accepts title, optional description, heartbeatIntervalSeconds, gracePeriodSeconds and packets (or vaultPackets for compatibility, never both). Use 1–10 packets, 50 KiB per encoded payload, heartbeat 15–31536000 seconds and grace 5–2592000 seconds. Each packet contains beneficiaryName, beneficiaryEmail, encryptedPayload, iv and serverKeyShare. Encode binary data as base64 or base64url. The 250 KiB JSON limit includes all packets. Never send the recipient share. Returns {protocol, rawCheckinToken}.
- GET /api/protocols returns an array with packet metadata and 20 recent audit entries per protocol. POST /api/protocols/:id/checkin returns {protocol, rawCheckinToken}. POST /api/protocols/:id/toggle-pause returns {protocol}. Triggered protocols are terminal.
- GET /api/checkin/:rawToken previews metadata. POST to the same path confirms and returns {message, rawCheckinToken}. Magic links cannot resume paused protocols.
- GET /api/claim/:packetId returns the encrypted packet and server share only after triggering. First GET records a claim. Anyone holding the packet ID can fetch it after release, including preview software. Claim status indicates retrieval, not verified identity or successful decryption.

Browser routes /claim/:packetId and /checkin/:rawToken are future frontend work. The owner must deliver the fragment independently. Before production add abuse controls, durable notification retries and a policy for sensitive logs.

JWT lifetime is seven days. Auth allows 10 requests per 15 minutes per IP including /me. Check-in and claim share 30 per 15 minutes. Counters are per process and reset on restart. Use shared storage for multiple instances. TRUST_PROXY_HOPS defaults to zero. Configure it only for a verified reverse proxy topology to avoid treating the proxy as the client. Set NODE_ENV=production on deployment. Do not send query parameters. Bodyless operations accept an empty object.
