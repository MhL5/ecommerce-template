-- AlterTable
ALTER TABLE "product_option" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "product_option_value" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true;

