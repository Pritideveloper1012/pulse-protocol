const { execFileSync } = require("node:child_process");

// Render starts the service with npm start. Fail closed if migrations fail.
if (process.env.RENDER === "true") {
  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
  execFileSync(process.execPath, [process.env.npm_execpath, "run", "db:deploy"], {
    stdio: "inherit",
  });
}
