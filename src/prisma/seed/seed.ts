import type { db as client } from "@/prisma/db";

import { buildSeed } from "./build";

type Database = typeof client;

/**
 * Every table the seed (or the app) writes, in dependency order. Truncated
 * with `--reset`; Better Auth's sessions and verifications go too.
 */
const tables = [
  "discount_redemption",
  "payment",
  "order_status_event",
  "order_item",
  "order",
  "cart_item",
  "cart",
  "wishlist_item",
  "address",
  "review",
  "product_attribute_value",
  "category_attribute",
  "attribute_option",
  "attribute",
  "product_image",
  "product_variant_option_value",
  "product_variant",
  "product_option_value",
  "product_option",
  "product",
  "brand",
  "category",
  "discount",
  "shipping_method",
  "verification",
  "session",
  "account",
  "user",
];

/**
 * Inserts the demo catalogue, users and order history in one transaction.
 *
 * With `reset`, every table is truncated first. Without it, the seed refuses
 * to run on a database that already has products, so it never mixes with
 * real data.
 */
async function seedDatabase(db: Database, { reset = false } = {}) {
  const data = await buildSeed();

  await db.$transaction(
    async (tx) => {
      if (reset) {
        // Fixed table names, not user input.
        await tx.$executeRawUnsafe(
          `truncate table ${tables.map((name) => `"${name}"`).join(", ")} cascade`,
        );
      } else {
        const existing = await tx.product.count();
        if (existing > 0)
          throw new Error(
            `The database already has ${existing} products. Run with --reset to wipe it and seed again.`,
          );
      }

      await tx.user.createMany({ data: data.userRows });
      await tx.account.createMany({ data: data.accountRows });
      await tx.category.createMany({ data: data.categoryRows });
      await tx.brand.createMany({ data: data.brandRows });
      await tx.product.createMany({ data: data.productRows });
      await tx.productOption.createMany({ data: data.optionRows });
      await tx.productOptionValue.createMany({ data: data.optionValueRows });
      await tx.productVariant.createMany({ data: data.variantRows });
      await tx.productVariantOptionValue.createMany({
        data: data.variantOptionRows,
      });
      await tx.productImage.createMany({ data: data.imageRows });
      await tx.attribute.createMany({ data: data.attributeRows });
      await tx.categoryAttribute.createMany({
        data: data.categoryAttributeRows,
      });
      await tx.productAttributeValue.createMany({ data: data.valueRows });
      await tx.review.createMany({ data: data.reviewRows });
      await tx.address.createMany({ data: data.addressRows });
      await tx.discount.createMany({ data: data.discountRows });
      await tx.shippingMethod.createMany({ data: data.shippingRows });
      await tx.order.createMany({ data: data.orderRows });
      await tx.orderItem.createMany({ data: data.itemRows });
      await tx.orderStatusEvent.createMany({ data: data.eventRows });
      await tx.payment.createMany({ data: data.paymentRows });
      await tx.discountRedemption.createMany({ data: data.redemptionRows });
    },
    // A remote database (e.g. Neon) needs more than the 5s default.
    { timeout: 120_000, maxWait: 20_000 },
  );

  return {
    users: data.userRows.length,
    logins: data.accountRows.length,
    categories: data.categoryRows.length,
    brands: data.brandRows.length,
    products: data.productRows.length,
    variants: data.variantRows.length,
    images: data.imageRows.length,
    attributes: data.attributeRows.length,
    reviews: data.reviewRows.length,
    discounts: data.discountRows.length,
    shippingMethods: data.shippingRows.length,
    orders: data.orderRows.length,
    orderItems: data.itemRows.length,
  };
}

export { seedDatabase };
