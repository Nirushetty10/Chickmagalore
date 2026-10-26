-- AlterTable
ALTER TABLE "Attraction" ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "imageAlt" TEXT,
ADD COLUMN     "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "imageAlt" TEXT,
ADD COLUMN     "imageUrl" TEXT;
