import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, Failure, hash, token, origin } from "../core";
import { profile, requireAuth, sign } from "../middleware/auth";
import { sendEmail } from "../services/notificationService";
import { env } from "../config/env";
const router = Router();
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const fullName = z.string().trim().min(1).max(150);
const password = z
  .string()
  .min(8)
  .max(72)
  .refine((p) => Buffer.byteLength(p) <= 72);
const strong = password
  .regex(/[a-z]/)
  .regex(/[A-Z]/)
  .regex(/[0-9]/)
  .regex(/[^A-Za-z0-9\s]/);
const link = z.string().regex(/^[a-f0-9]{64}$/);
const credentials = z.strictObject({
  email,
  password,
  acceptedTerms: z.literal("1.0"),
});
const dummy = bcrypt.hashSync("unused credential", 12);
const invalid = () =>
  new Failure(400, "This link is invalid, expired or already used.");
const revoke = {
  sessionVersion: { increment: 1 },
  resetHash: null,
  resetUntil: null,
  verifyHash: null,
  verifyUntil: null,
};
async function issue(
  user: { id: string; email: string; sessionVersion: number },
  kind: "verify" | "reset",
) {
  if (!env.RESEND_API_KEY) return false;
  const verify = kind === "verify";
  const { rawCheckinToken: raw, checkinToken: digest } = token();
  const minutes = verify ? 60 : 15;
  const until = new Date(Date.now() + minutes * 60000);
  const cooldown = new Date(until.getTime() - 60000);
  const result = await db.user.updateMany({
    where: {
      id: user.id,
      sessionVersion: user.sessionVersion,
      ...(verify
        ? {
            emailVerifiedAt: null,
            OR: [{ verifyUntil: null }, { verifyUntil: { lte: cooldown } }],
          }
        : { OR: [{ resetUntil: null }, { resetUntil: { lte: cooldown } }] }),
    },
    data: verify
      ? { verifyHash: digest, verifyUntil: until }
      : { resetHash: digest, resetUntil: until },
  });
  if (!result.count) return true;
  const subject = verify
    ? "Verify your PulseProtocol email"
    : "Reset your PulseProtocol password";
  const url = origin + (verify ? "/verify-email#" : "/reset-password#") + raw;
  return sendEmail(
    kind,
    user.email,
    subject,
    [
      subject,
      url,
      "This single-use link expires in " + minutes + " minutes.",
      "If you did not request this, ignore this email. Never forward this link.",
    ].join("\n\n"),
  );
}
router.post("/register", async (req, res) => {
  const {
    password,
    email: address,
    fullName: name,
  } = credentials.extend({ password: strong, fullName }).parse(req.body);
  const { sessionVersion, ...user } = await db.user.create({
    data: {
      email: address,
      fullName: name,
      passwordHash: await bcrypt.hash(password, 12),
    },
    select: { ...profile, sessionVersion: true },
  });
  const sent = await issue({ ...user, sessionVersion }, "verify").catch(
    () => false,
  );
  res.status(201).json({
    user,
    token: sign(user.id, sessionVersion),
    verificationSent: sent,
  });
});
router.post("/login", async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const row = await db.user.findUnique({
    where: { email },
    select: { ...profile, passwordHash: true, sessionVersion: true },
  });
  const valid = await bcrypt.compare(password, row?.passwordHash ?? dummy);
  if (!row || !valid) throw new Failure(401, "Invalid credentials");
  const { passwordHash, sessionVersion, ...user } = row;
  res.json({ user, token: sign(user.id, sessionVersion) });
});
router.get("/me", requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});
router.post("/profile", requireAuth, async (req, res) => {
  const data = z.strictObject({ fullName }).parse(req.body);
  const user = await db.user.update({
    where: { id: res.locals.user.id, sessionVersion: res.locals.version },
    data,
    select: profile,
  });
  res.json({ user });
});
router.post("/resend-verification", requireAuth, async (_req, res) => {
  if (res.locals.user.emailVerifiedAt)
    throw new Failure(409, "Already verified.");
  const ok = await issue(
    { ...res.locals.user, sessionVersion: res.locals.version },
    "verify",
  );
  if (!ok)
    throw new Failure(
      503,
      "Verification email unavailable. Try again in a minute.",
    );
  res.json({ message: "Check your inbox. Allow a minute between requests." });
});
router.post("/verify-email", requireAuth, async (req, res) => {
  const { token } = z.strictObject({ token: link }).parse(req.body);
  const result = await db.user.updateMany({
    where: {
      id: res.locals.user.id,
      verifyHash: hash(token),
      verifyUntil: { gt: new Date() },
      sessionVersion: res.locals.version,
    },
    data: { emailVerifiedAt: new Date(), verifyHash: null, verifyUntil: null },
  });
  if (!result.count) throw invalid();
  res.json({ message: "Email verified." });
});
router.post("/forgot-password", async (req, res) => {
  const data = z.strictObject({ email }).parse(req.body);
  if (!env.RESEND_API_KEY)
    throw new Failure(503, "Password recovery email is not configured.");
  const user = await db.user.findUnique({
    where: data,
    select: { id: true, email: true, sessionVersion: true },
  });
  res.status(202).json({
    message:
      "If the address is registered, check your inbox for a reset link. It expires in 15 minutes.",
  });
  if (user)
    void issue(user, "reset").catch(() =>
      console.error("Recovery email unavailable"),
    );
});
router.post("/reset-password", async (req, res) => {
  const data = z
    .strictObject({ token: link, password: strong })
    .parse(req.body);
  const resetHash = hash(data.token);
  const target = await db.user.findUnique({
    where: { resetHash },
    select: { resetUntil: true },
  });
  if (!target?.resetUntil || target.resetUntil <= new Date()) throw invalid();
  const passwordHash = await bcrypt.hash(data.password, 12);
  const result = await db.user.updateMany({
    where: { resetHash, resetUntil: { gt: new Date() } },
    data: { ...revoke, passwordHash },
  });
  if (!result.count) throw invalid();
  res.json({ message: "Password reset. Sign in again on each device." });
});
router.post("/change-password", requireAuth, async (req, res) => {
  const data = z
    .strictObject({ currentPassword: password, password: strong })
    .parse(req.body);
  const where = { id: res.locals.user.id, sessionVersion: res.locals.version };
  const row = await db.user.findFirst({
    where,
    select: { passwordHash: true },
  });
  if (!row || !(await bcrypt.compare(data.currentPassword, row.passwordHash)))
    throw new Failure(400, "Incorrect current password.");
  if (data.currentPassword === data.password)
    throw new Failure(400, "Choose a different password.");
  await db.user.update({
    where,
    data: { ...revoke, passwordHash: await bcrypt.hash(data.password, 12) },
    select: { id: true },
  });
  res.json({ message: "Password changed. Sign in again on each device." });
});
router.post("/logout-all", requireAuth, async (_req, res) => {
  await db.user.update({
    where: { id: res.locals.user.id, sessionVersion: res.locals.version },
    data: revoke,
    select: { id: true },
  });
  res.json({ message: "Signed out on all devices." });
});
export default router;
