import { Router } from "express";
import { z } from "zod";
import { db, hash, metadata, Failure, checkin } from "../core";
const router = Router();
const lookup = (value: string) => ({
  checkinToken: hash(
    z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(value),
  ),
});
router.get("/:rawToken", async (req, res) => {
  const row = await db.protocol.findUnique({
    where: lookup(req.params.rawToken),
    select: metadata,
  });
  if (!row) throw new Failure(404, "Invalid or expired link");
  res.json(row);
});
router.post("/:rawToken", async (req, res) => {
  const { rawCheckinToken } = await checkin(lookup(req.params.rawToken));
  res.json({ message: "Check-in completed", rawCheckinToken });
});
export default router;
