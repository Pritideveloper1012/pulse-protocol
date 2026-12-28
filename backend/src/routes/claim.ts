import { Router } from "express";
import { z } from "zod";
import { db, hash, Failure } from "../core";
const router = Router();
router.head("/:packetId", (_req, res) => {
  res.sendStatus(405);
});
router.get("/:packetId", async (req, res) => {
  const id = z.uuid().parse(req.params.packetId);
  res.json(
    await db.$transaction(async (tx) => {
      const row = await tx.vaultPacket.findUnique({
        where: { id },
        include: { protocol: { select: { title: true, status: true } } },
      });
      if (!row) throw new Failure(404, "Packet not found");
      if (row.protocol.status !== "TRIGGERED")
        throw new Failure(403, "Protocol has not been triggered yet");
      const changed = await tx.vaultPacket.updateMany({
        where: { id, isClaimed: false },
        data: { isClaimed: true, claimedAt: new Date() },
      });
      if (changed.count)
        await tx.auditLog.create({
          data: {
            protocolId: row.protocolId,
            eventType: "PACKET_CLAIMED",
            metadata: { packetId: id },
          },
        });
      const packet = await tx.vaultPacket.findUniqueOrThrow({
        where: { id },
        select: {
          id: true,
          beneficiaryName: true,
          encryptedPayload: true,
          iv: true,
          serverKeyShare: true,
          claimedAt: true,
        },
      });
      return { ...packet, protocolTitle: row.protocol.title };
    }),
  );
});

router.get("/:packetId/rehearsal", async (req, res) => {
  const id = z.uuid().parse(req.params.packetId);
  const row = await db.vaultPacket.findFirst({
    where: { id, protocol: { status: { not: "TRIGGERED" } } },
    select: { rehearsal: true },
  });
  if (!row?.rehearsal)
    throw new Failure(
      404,
      "Practice unavailable. Check release status or ask the owner for a new protocol.",
    );
  res.json(row);
});
router.post("/:packetId/rehearsal", async (req, res) => {
  const id = z.uuid().parse(req.params.packetId);
  const { proof } = z
    .strictObject({ proof: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })
    .parse(req.body);
  const where = {
    id,
    proofHash: hash(proof),
    protocol: { status: { not: "TRIGGERED" as const } },
  };
  const result = await db.vaultPacket.updateMany({
    where: { ...where, rehearsedAt: null },
    data: { rehearsedAt: new Date() },
  });
  if (!result.count && !(await db.vaultPacket.count({ where })))
    throw new Failure(
      403,
      "Practice failed. Check your link and release status.",
    );
  res.json({ ok: true });
});
export default router;
