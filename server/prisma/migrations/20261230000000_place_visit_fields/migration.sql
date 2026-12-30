-- All optional: an unknown value stays empty.
ALTER TABLE "Attraction"
  ADD COLUMN "openingTime" TEXT,
  ADD COLUMN "closingTime" TEXT,
  ADD COLUMN "closedDays" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "bestMonths" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "effort" TEXT,
  ADD COLUMN "familyFriendly" BOOLEAN,
  ADD COLUMN "visitNote" TEXT;
