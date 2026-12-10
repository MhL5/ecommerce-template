-- Checkout saved order lines of Products without Options with no variant_id,
-- so cancelling those orders didn't put the stock back (#7). Point each such
-- line at its Product's Default Variant (the one checkout took stock from).
UPDATE "order_item" AS oi
SET "variant_id" = (
  SELECT v."id"
  FROM "product_variant" AS v
  WHERE v."product_id" = oi."product_id"
  ORDER BY v."is_default" DESC, v."position" ASC
  LIMIT 1
)
WHERE oi."variant_id" IS NULL
  AND oi."product_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "product_option" AS o WHERE o."product_id" = oi."product_id"
  );
