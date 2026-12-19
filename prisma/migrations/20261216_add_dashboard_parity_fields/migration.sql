-- Add paymentMode and real-time agent heartbeat tracking fields to Shop
ALTER TABLE "Shop"
  ADD COLUMN IF NOT EXISTS "paymentMode" TEXT NOT NULL DEFAULT 'BOTH',
  ADD COLUMN IF NOT EXISTS "agentLastSeenAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "agentMachineName" TEXT,
  ADD COLUMN IF NOT EXISTS "agentVersion" TEXT;
