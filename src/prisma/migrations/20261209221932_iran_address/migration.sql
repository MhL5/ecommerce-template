-- Iran-only addresses (#5): recipient name and mobile, province, city, one
-- free-text street address and a 10-digit postal code. Country, company,
-- region and the second address line go away.
--
-- Existing rows are mapped best-effort so the migration runs on a database
-- with data: names are joined, region becomes province, the two address lines
-- are joined, phone becomes the recipient mobile (empty when there was none).
-- Mapped rows are not checked against the province list or the mobile and
-- postal code formats, so re-seed (`pnpm db:seed`) for valid demo data.

-- AlterTable
ALTER TABLE "address"
ADD COLUMN "recipient_name" TEXT,
ADD COLUMN "recipient_mobile" TEXT,
ADD COLUMN "province" TEXT,
ADD COLUMN "street_address" TEXT;

UPDATE "address"
SET
    "recipient_name" = trim(concat_ws(' ', "first_name", "last_name")),
    "recipient_mobile" = coalesce("phone", ''),
    "province" = "region",
    "street_address" = concat_ws(', ', "address1", nullif("address2", ''));

ALTER TABLE "address"
ALTER COLUMN "recipient_name" SET NOT NULL,
ALTER COLUMN "recipient_mobile" SET NOT NULL,
ALTER COLUMN "province" SET NOT NULL,
ALTER COLUMN "street_address" SET NOT NULL,
DROP COLUMN "first_name",
DROP COLUMN "last_name",
DROP COLUMN "company",
DROP COLUMN "address1",
DROP COLUMN "address2",
DROP COLUMN "region",
DROP COLUMN "country",
DROP COLUMN "phone";

-- Order address snapshots get the same shape.
UPDATE "order"
SET "shipping_address" = jsonb_build_object(
    'recipientName', trim(concat_ws(' ', "shipping_address"->>'firstName', "shipping_address"->>'lastName')),
    'recipientMobile', coalesce("shipping_address"->>'phone', ''),
    'province', coalesce("shipping_address"->>'region', ''),
    'city', coalesce("shipping_address"->>'city', ''),
    'streetAddress', concat_ws(', ', "shipping_address"->>'address1', nullif("shipping_address"->>'address2', '')),
    'postalCode', coalesce("shipping_address"->>'postalCode', '')
)
WHERE "shipping_address" ? 'address1';

UPDATE "order"
SET "billing_address" = jsonb_build_object(
    'recipientName', trim(concat_ws(' ', "billing_address"->>'firstName', "billing_address"->>'lastName')),
    'recipientMobile', coalesce("billing_address"->>'phone', ''),
    'province', coalesce("billing_address"->>'region', ''),
    'city', coalesce("billing_address"->>'city', ''),
    'streetAddress', concat_ws(', ', "billing_address"->>'address1', nullif("billing_address"->>'address2', '')),
    'postalCode', coalesce("billing_address"->>'postalCode', '')
)
WHERE "billing_address" ? 'address1';
