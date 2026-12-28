ALTER TABLE "User"
 ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ(3),
 ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "resetHash" TEXT,
 ADD COLUMN "resetUntil" TIMESTAMPTZ(3),
 ADD COLUMN "verifyHash" TEXT,
 ADD COLUMN "verifyUntil" TIMESTAMPTZ(3);
CREATE UNIQUE INDEX "User_resetHash_key" ON "User"("resetHash");
CREATE UNIQUE INDEX "User_verifyHash_key" ON "User"("verifyHash");
