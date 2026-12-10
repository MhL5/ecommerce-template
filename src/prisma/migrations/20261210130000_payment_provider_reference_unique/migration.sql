-- A provider's payment reference is unique, so a repeated gateway callback
-- finds the same Payment row and can't pay an Order twice.

-- DropIndex
DROP INDEX "payment_provider_reference_idx";

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "transaction_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "payment_provider_reference_uq" ON "payment"("provider", "provider_reference");
