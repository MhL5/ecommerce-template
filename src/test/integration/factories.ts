import type { placeOrderSchema } from "@/features/checkout/utils/schema";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";
import type { z } from "zod";

import { cookieJar } from "./cookies";

/*
 * Small builders for integration tests. Each creates the least the app needs
 * and takes overrides for the fields a test cares about.
 */

let sequence = 0;
/** Unique per call within a run, e.g. `product-3`. */
const unique = (prefix: string) => `${prefix}-${++sequence}`;

function createCategory(overrides: Partial<Prisma.CategoryCreateInput> = {}) {
  const slug = unique("category");
  return db.category.create({ data: { slug, name: slug, ...overrides } });
}

type ProductOverrides = {
  /** Price of the Default Variant. */
  price?: number;
  stock?: number;
  categoryId?: string;
};

/** An active Product without Options, with its Default Variant in stock. */
async function createProduct({
  price = 10_000,
  stock = 10,
  categoryId,
}: ProductOverrides = {}) {
  const slug = unique("product");
  const product = await db.product.create({
    data: {
      slug,
      name: slug,
      status: "active",
      categoryId: categoryId ?? (await createCategory()).id,
      variants: {
        create: { price, stock, isDefault: true, sku: slug.toUpperCase() },
      },
    },
    include: { variants: true },
  });
  return { product, variant: product.variants[0]! };
}

/** A Customer account (Better Auth `user` row) with a unique mobile number. */
function createUser(overrides: Partial<Prisma.UserCreateInput> = {}) {
  const name = unique("customer");
  return db.user.create({
    data: {
      id: crypto.randomUUID(),
      name,
      email: `${name}@example.test`,
      phoneNumber: `0999${String(sequence).padStart(7, "0")}`,
      phoneNumberVerified: true,
      role: "user",
      ...overrides,
    },
  });
}

/** An active 10%-off code with no limits. */
function createDiscount(
  overrides: Partial<Prisma.DiscountUncheckedCreateInput> = {},
) {
  return db.discount.create({
    data: {
      code: unique("CODE").toUpperCase(),
      kind: "percent",
      value: 10,
      ...overrides,
    },
  });
}

function createShippingMethod(
  overrides: Partial<Prisma.ShippingMethodCreateInput> = {},
) {
  return db.shippingMethod.create({
    data: { code: "standard", name: "Standard", price: 500, ...overrides },
  });
}

type CartOwner = { userId: string } | { guest: true };

/**
 * Puts a Variant in a Customer's cart, or in a Guest cart whose token is set
 * as the `cart_token` cookie, as the browser would have it. A line already
 * there is set to `quantity`.
 */
async function addToCart(owner: CartOwner, variantId: string, quantity = 1) {
  let cart;
  if ("userId" in owner) {
    cart = await db.cart.upsert({
      where: { userId: owner.userId },
      create: { userId: owner.userId },
      update: {},
    });
  } else {
    const token = cookieJar.get("cart_token") ?? crypto.randomUUID();
    cart = await db.cart.upsert({
      where: { token },
      create: { token, expiresAt: new Date(Date.now() + 86_400_000) },
      update: {},
    });
    cookieJar.set("cart_token", token);
  }
  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    create: { cartId: cart.id, variantId, quantity },
    update: { quantity },
  });
  return cart;
}

type PlaceOrderInput = z.output<typeof placeOrderSchema>;

/** What the checkout form sends, with a valid address and the `standard` method. */
function placeOrderInput(
  overrides: Partial<PlaceOrderInput> = {},
): PlaceOrderInput {
  return {
    email: "guest@example.test",
    recipientName: "Sara Ahmadi",
    recipientMobile: "09121234567",
    province: "تهران",
    city: "Tehran",
    streetAddress: "12 Valiasr St",
    postalCode: "1234567890",
    shippingMethod: "standard",
    ...overrides,
  };
}

export {
  addToCart,
  createCategory,
  createDiscount,
  createProduct,
  createShippingMethod,
  createUser,
  placeOrderInput,
};
