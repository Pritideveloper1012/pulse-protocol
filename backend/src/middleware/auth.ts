import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { db, Failure } from "../core";
import { env } from "../config/env";
const secret = env.JWT_SECRET;
export const profile = {
  id: true,
  email: true,
  emailVerifiedAt: true,
  fullName: true,
  createdAt: true,
  updatedAt: true,
} as const;
export const sign = (id: string, version: number) =>
  jwt.sign({ version }, secret, {
    subject: id,
    algorithm: "HS256",
    expiresIn: "7d",
  });
export const requireAuth: RequestHandler = async (req, res, next) => {
  const bearer = req.get("authorization")?.match(/^Bearer (\S+)$/i);
  let id: string, version: number;
  try {
    const payload = jwt.verify(bearer?.[1] ?? "", secret, {
      algorithms: ["HS256"],
    });
    version = z
      .int()
      .nonnegative()
      .parse(typeof payload === "object" ? payload.version : null);
    id = z.uuid().parse(typeof payload === "object" ? payload.sub : null);
  } catch {
    throw new Failure(401, "Invalid or expired bearer token");
  }
  const user = await db.user.findUnique({
    where: { id, sessionVersion: version },
    select: profile,
  });
  if (!user) throw new Failure(401, "User unavailable");
  res.locals.version = version;
  res.locals.user = user;
  next();
};
