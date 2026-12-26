-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ProtocolStatus" AS ENUM ('ACTIVE', 'WARNING_SENT', 'GRACE_PERIOD', 'TRIGGERED', 'PAUSED');

-- CreateEnum
CREATE TYPE "AuditEventType" AS ENUM ('CREATED', 'CHECKIN_COMPLETED', 'WARNING_DISPATCHED', 'PROTOCOL_TRIGGERED', 'PACKET_CLAIMED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Protocol" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "heartbeatIntervalSeconds" INTEGER NOT NULL,
    "gracePeriodSeconds" INTEGER NOT NULL,
    "lastCheckinAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkinToken" TEXT NOT NULL,
    "status" "ProtocolStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Protocol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultPacket" (
    "id" UUID NOT NULL,
    "protocolId" UUID NOT NULL,
    "beneficiaryName" TEXT NOT NULL,
    "beneficiaryEmail" TEXT NOT NULL,
    "encryptedPayload" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "serverKeyShare" TEXT NOT NULL,
    "isClaimed" BOOLEAN NOT NULL DEFAULT false,
    "claimedAt" TIMESTAMPTZ(3),

    CONSTRAINT "VaultPacket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "protocolId" UUID NOT NULL,
    "eventType" "AuditEventType" NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Protocol_checkinToken_key" ON "Protocol"("checkinToken");

-- CreateIndex
CREATE INDEX "Protocol_userId_createdAt_idx" ON "Protocol"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Protocol_status_lastCheckinAt_idx" ON "Protocol"("status", "lastCheckinAt");

-- CreateIndex
CREATE INDEX "VaultPacket_protocolId_isClaimed_idx" ON "VaultPacket"("protocolId", "isClaimed");

-- CreateIndex
CREATE INDEX "AuditLog_protocolId_createdAt_idx" ON "AuditLog"("protocolId", "createdAt");

-- AddForeignKey
ALTER TABLE "Protocol" ADD CONSTRAINT "Protocol_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultPacket" ADD CONSTRAINT "VaultPacket_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_protocolId_fkey" FOREIGN KEY ("protocolId") REFERENCES "Protocol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Protocol"
  ADD CONSTRAINT "positive_heartbeat" CHECK ("heartbeatIntervalSeconds" > 0),
  ADD CONSTRAINT "nonnegative_grace" CHECK ("gracePeriodSeconds" >= 0);
ALTER TABLE "VaultPacket"
  ADD CONSTRAINT "consistent_claim" CHECK ("isClaimed" = ("claimedAt" IS NOT NULL));
