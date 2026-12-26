import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, Failure } from "../core";
import { profile, requireAuth, sign } from "../middleware/auth";
const router = Router();
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const credentials = z.strictObject({
  email,
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((p) => Buffer.byteLength(p) <= 72, "Maximum 72 UTF-8 bytes"),
});
router.post("/register", async (req, res) => {
  const { password, ...fields } = credentials
    .extend({
      password: credentials.shape.password
        .regex(/[a-z]/)
        .regex(/[A-Z]/)
        .regex(/[0-9]/)
        .regex(/[^A-Za-z0-9\s]/),
      fullName: z.string().trim().min(1).max(150),
    })
    .parse(req.body);
  const user = await db.user.create({
    data: { ...fields, passwordHash: await bcrypt.hash(password, 12) },
    select: profile,
  });
  res.status(201).json({ user, token: sign(user.id) });
});
const dummy = bcrypt.hashSync("unused credential", 12);
router.post("/login", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const row = await db.user.findUnique({ where: { email } });
  const valid = await bcrypt.compare(password, row?.passwordHash ?? dummy);
  if (!row || !valid) throw new Failure(401, "Invalid credentials");
  const { passwordHash, ...user } = row;
  res.json({ user, token: sign(user.id) });
});
router.get("/me", requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});
export default router;
