import { Router } from "express";
import { z } from "zod";
import { db, token, checkin, Failure } from "../core";
import { requireAuth } from "../middleware/auth";
import { email } from "./auth";
const router = Router();
router.use(requireAuth);
const encoded = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9+/_-]+={0,2}$/);
const packet = z
  .strictObject({
    beneficiaryName: z.string().trim().min(1).max(150),
    beneficiaryEmail: email,
    encryptedPayload: encoded.max(50 * 1024),
    iv: encoded.max(128),
    serverKeyShare: encoded.max(512),
    rehearsal: z
      .string()
      .regex(/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/)
      .optional(),
    proofHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .refine((p) => !!p.rehearsal === !!p.proofHash, "Incomplete rehearsal");
const input = z
  .strictObject({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(5000).default(""),
    heartbeatIntervalSeconds: z.int32().min(15).max(31536000),
    gracePeriodSeconds: z.int32().min(5).max(2592000),
    packets: z.array(packet).min(1).max(10).optional(),
    vaultPackets: z.array(packet).min(1).max(10).optional(),
  })
  .transform(({ packets, vaultPackets, ...fields }, ctx) => {
    const items = packets ?? vaultPackets;
    if (!items || (packets && vaultPackets)) {
      ctx.addIssue({
        code: "custom",
        message: "Provide exactly one packet array",
      });
      return z.NEVER;
    }
    return { ...fields, vaultPackets: items };
  });
const include = {
  vaultPackets: {
    select: {
      id: true,
      beneficiaryName: true,
      beneficiaryEmail: true,
      isClaimed: true,
      rehearsal: true,
      rehearsedAt: true,
      claimedAt: true,
    },
  },
  auditLogs: { take: 20, orderBy: { createdAt: "desc" as const } },
};
router.post("/", async (req, res) => {
  const { vaultPackets, ...fields } = input.parse(req.body);
  const { rawCheckinToken, checkinToken } = token();
  // Nested Prisma writes commit the protocol, packets and audit together.
  const protocol = await db.$transaction((tx) =>
    tx.protocol.create({
      data: {
        ...fields,
        userId: res.locals.user.id,
        checkinToken,
        vaultPackets: { create: vaultPackets },
        auditLogs: { create: { eventType: "CREATED" } },
      },
      include,
    }),
  );
  res.status(201).json({ protocol, rawCheckinToken });
});
router.get("/", async (_req, res) => {
  res.json(
    await db.protocol.findMany({
      where: { userId: res.locals.user.id },
      include,
      orderBy: { createdAt: "desc" },
    }),
  );
});
router.post("/:id/checkin", async (req, res) => {
  res.json(
    await checkin({
      id: z.uuid().parse(req.params.id),
      userId: res.locals.user.id,
    }),
  );
});
router.post("/:id/toggle-pause", async (req, res) => {
  const where = {
    id: z.uuid().parse(req.params.id),
    userId: res.locals.user.id,
  };
  const row = await db.protocol.findFirst({ where });
  if (!row) throw new Failure(404, "Protocol not found");
  if (row.status === "TRIGGERED")
    throw new Failure(409, "Protocol already triggered");
  const [protocol] = await db.protocol.updateManyAndReturn({
    where: { ...where, status: row.status, updatedAt: row.updatedAt },
    data:
      row.status === "PAUSED"
        ? { status: "ACTIVE", lastCheckinAt: new Date() }
        : { status: "PAUSED" },
  });
  if (!protocol) throw new Failure(409, "Protocol changed, refresh and retry");
  res.json({ protocol });
});
export default router;
