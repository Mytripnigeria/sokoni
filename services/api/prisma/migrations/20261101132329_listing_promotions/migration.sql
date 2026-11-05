-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "boostedUntil" TIMESTAMP(3),
ADD COLUMN     "featuredAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Listing_status_featuredAt_idx" ON "Listing"("status", "featuredAt");

-- CreateIndex
CREATE INDEX "Listing_status_boostedUntil_idx" ON "Listing"("status", "boostedUntil");
