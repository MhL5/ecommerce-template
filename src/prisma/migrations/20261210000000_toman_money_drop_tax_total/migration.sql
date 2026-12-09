-- AlterTable
ALTER TABLE "order" DROP COLUMN "tax_total",
ALTER COLUMN "currency" SET DEFAULT 'IRT';

-- AlterTable
ALTER TABLE "payment" ALTER COLUMN "currency" SET DEFAULT 'IRT';

