import { env } from "./config/env";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
export const origin = env.FRONTEND_ORIGIN;
export const db = new PrismaClient({
  omit: { protocol: { checkinToken: true } },
});
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const hash = (raw: string) =>
  createHash("sha256").update(raw).digest("hex");
export function token() {
  const rawCheckinToken = randomBytes(32).toString("hex");
  return { rawCheckinToken, checkinToken: hash(rawCheckinToken) };
}
export const metadata = {
  title: true,
  status: true,
  lastCheckinAt: true,
  heartbeatIntervalSeconds: true,
} as const;
export async function checkin(
  where: { id: string; userId: string } | { checkinToken: string },
) {
  const { rawCheckinToken, checkinToken } = token();
  return db.$transaction(async (tx) => {
    const current = await tx.protocol.findFirst({
      where,
      select: { id: true, status: true },
    });
    if (!current) throw new Failure(404, "Invalid or expired link or protocol");
    if (current.status === "TRIGGERED")
      throw new Failure(409, "Protocol already triggered");
    const magic = "checkinToken" in where;
    if (magic && current.status === "PAUSED")
      throw new Failure(409, "Protocol paused");
    const changed = await tx.protocol.updateMany({
      where: {
        ...where,
        status: { notIn: magic ? ["TRIGGERED", "PAUSED"] : ["TRIGGERED"] },
      },
      data: { status: "ACTIVE", lastCheckinAt: new Date(), checkinToken },
    });
    if (!changed.count)
      throw new Failure(409, "Protocol changed or link expired");
    const protocol = await tx.protocol.findUniqueOrThrow({
      where: { id: current.id },
    });
    await tx.auditLog.create({
      data: { protocolId: current.id, eventType: "CHECKIN_COMPLETED" },
    });
    return { protocol, rawCheckinToken };
  });
}
