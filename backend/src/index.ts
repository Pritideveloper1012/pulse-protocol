import { env } from "./config/env";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { origin, Failure } from "./core";
import express, { ErrorRequestHandler } from "express";
import cors from "cors";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import auth from "./routes/auth";
import protocols from "./routes/protocols";
import checkin from "./routes/checkin";
import claim from "./routes/claim";
import { startHeartbeat } from "./workers/heartbeat";
export const app = express();
app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use(helmet());
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.headers.origin !== undefined && req.headers.origin !== origin)
    throw new Failure(403, "Origin forbidden");
  const start = Date.now();
  res.on("finish", () =>
    console.info(
      req.method,
      req.route?.path ?? "unmatched",
      res.statusCode,
      Date.now() - start + "ms",
    ),
  );
  next();
});
app.use(
  cors({
    origin,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

function limiter(limit: number) {
  return rateLimit({
    windowMs: 900000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: "Too many requests" },
  });
}
app.use("/api/auth", limiter(10));
app.use(["/api/checkin", "/api/claim"], limiter(30));
app.use(express.json({ limit: "250kb" }));
const empty = z.strictObject({});
app.use((req, _res, next) => {
  empty.parse(req.query);
  const acceptsFields =
    req.method === "POST" &&
    /^\/api\/(auth\/(register|login|profile|verify-email|forgot-password|reset-password|change-password)|protocols|claim\/[\w-]+\/rehearsal)\/?$/i.test(
      req.path,
    );
  if (!acceptsFields) empty.optional().parse(req.body);
  next();
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});
app.use("/api/auth", auth);
app.use("/api/protocols", protocols);
app.use("/api/checkin", checkin);
app.use("/api/claim", claim);
app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof Failure)
    res.status(err.status).json({ message: err.message });
  else if (err instanceof ZodError)
    res.status(400).json({
      message: "Invalid input",
      fields: err.issues.map((i) => i.path.join(".")),
    });
  else if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002"
  )
    res.status(409).json({ message: "Duplicate record" });
  else if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2025"
  )
    res.status(404).json({ message: "Record not found" });
  else if ([400, 413, 415].includes(err?.status))
    res.status(err.status).json({ message: "Invalid request body" });
  else {
    console.error("Internal request error");
    res.status(500).json({ message: "Internal server error" });
  }
};
app.use(errors);
if (require.main === module) {
  const port = env.PORT;
  if (env.ENABLE_EMBEDDED_WORKER) startHeartbeat();
  app.listen(port, () => console.info("PulseProtocol listening on", port));
}
