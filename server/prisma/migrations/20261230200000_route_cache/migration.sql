CREATE TABLE "RouteDistance" (
  "fromKey" TEXT NOT NULL,
  "toKey" TEXT NOT NULL,
  "km" DOUBLE PRECISION NOT NULL,
  "minutes" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RouteDistance_pkey" PRIMARY KEY ("fromKey", "toKey")
);
CREATE INDEX "RouteDistance_toKey_idx" ON "RouteDistance"("toKey");
