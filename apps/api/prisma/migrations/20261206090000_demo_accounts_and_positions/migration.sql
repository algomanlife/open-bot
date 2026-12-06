-- Exchange account addresses, position grouping and demo rows (additive only)
ALTER TABLE "ExchangeCredential" ADD COLUMN "address" TEXT;
ALTER TABLE "ExchangeCredential" ADD COLUMN "demo" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Trade" ADD COLUMN "account" TEXT;
ALTER TABLE "Trade" ADD COLUMN "positionRef" TEXT;
ALTER TABLE "Trade" ADD COLUMN "closeReason" TEXT;
ALTER TABLE "Trade" ADD COLUMN "meta" JSONB;
ALTER TABLE "Trade" ADD COLUMN "demo" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Trade_market_createdAt_idx" ON "Trade"("market", "createdAt");
CREATE INDEX "Trade_positionRef_idx" ON "Trade"("positionRef");

ALTER TABLE "Alert" ADD COLUMN "demo" BOOLEAN NOT NULL DEFAULT false;
