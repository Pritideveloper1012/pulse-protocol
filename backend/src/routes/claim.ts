import { Router } from "express";
import { z } from "zod";
import { db, Failure } from "../core";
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
export default router;
