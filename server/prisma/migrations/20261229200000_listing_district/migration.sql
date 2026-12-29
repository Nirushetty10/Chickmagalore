ALTER TABLE "Listing" ADD COLUMN "destinationId" UUID;
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Destination"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Listing_destinationId_idx" ON "Listing"("destinationId");

INSERT INTO "Destination" ("id", "slug", "name", "state", "updatedAt") VALUES
  (gen_random_uuid(), 'chikmagalur', 'Chikmagalur', 'Karnataka', now()),
  (gen_random_uuid(), 'kodagu', 'Kodagu', 'Karnataka', now()),
  (gen_random_uuid(), 'hassan', 'Hassan', 'Karnataka', now())
ON CONFLICT ("slug") DO NOTHING;

-- Everything listed so far is in Chikmagalur.
UPDATE "Listing" SET "destinationId" = (SELECT "id" FROM "Destination" WHERE "slug" = 'chikmagalur');
