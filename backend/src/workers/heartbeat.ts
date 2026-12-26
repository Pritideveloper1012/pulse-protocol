import { env } from "../config/env";
import { db, token } from "../core";
import cron from "node-cron";
import { notify } from "../services/notificationService";
let isRunning = false;
export async function runHeartbeatCheck() {
  if (isRunning) return;
  isRunning = true;
  try {
    await scan();
  } finally {
    isRunning = false;
  }
}
async function scan() {
  for (const status of ["ACTIVE", "WARNING_SENT"] as const) {
    const warning = status === "ACTIVE";
    // Compare against the database clock, then recheck the snapshot on write.
    const due = await db.$queryRaw<
      {
        id: string;
        updatedAt: Date;
        lastCheckinAt: Date;
        checkinToken: string;
      }[]
    >`
 SELECT id,"updatedAt","lastCheckinAt","checkinToken" FROM "Protocol"
 WHERE status = ${status}::"ProtocolStatus"
 AND NOW() > "lastCheckinAt" + "heartbeatIntervalSeconds" * interval '1 second'
 + CASE WHEN ${warning} THEN interval '0 seconds' ELSE "gracePeriodSeconds" * interval '1 second' END`;
    for (const row of due) {
      try {
        const fresh = token();
        const result = await db.$transaction(async (tx) => {
          const update = await tx.protocol.updateMany({
            where: { ...row, status },
            data: {
              status: warning ? "WARNING_SENT" : "TRIGGERED",
              checkinToken: fresh.checkinToken,
            },
          });
          if (!update.count) return null;
          await tx.auditLog.create({
            data: {
              protocolId: row.id,
              eventType: warning ? "WARNING_DISPATCHED" : "PROTOCOL_TRIGGERED",
            },
          });
          return tx.protocol.findUniqueOrThrow({
            where: { id: row.id },
            select: {
              user: { select: { email: true } },
              vaultPackets: { select: { id: true, beneficiaryEmail: true } },
            },
          });
        });
        if (!result) continue;
        if (warning)
          await notify("checkin", result.user.email, fresh.rawCheckinToken);
        else
          for (const packet of result.vaultPackets)
            await notify("claim", packet.beneficiaryEmail, packet.id);
      } catch {
        console.error("Heartbeat transition failed", row.id);
      }
    }
  }
}
export function startHeartbeat() {
  return cron.schedule(
    env.HEARTBEAT_CRON,
    async () => {
      try {
        await runHeartbeatCheck();
      } catch {
        console.error("Heartbeat database query failed");
      }
    },
    { noOverlap: true },
  );
}
if (require.main === module) startHeartbeat();
