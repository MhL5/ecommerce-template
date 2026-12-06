import type { Cart, CartItem } from "@/features/cart/types";
import { MAX_QUANTITY_PER_LINE } from "@/features/cart/utils/lines";
import { getProducts } from "@/features/products/server/queries";
import { hasVariants } from "@/features/products/utils/product";
import { db } from "@/prisma/db";
import { cookies } from "next/headers";

/*
 * Carts live in the database: one per signed-in user, or one per guest found
 * by the httpOnly `cart_token` cookie. The first time a signed-in user's cart
 * is read, a guest cart from the same browser is merged into it.
 */

const CART_COOKIE = "cart_token";
const GUEST_CART_DAYS = 30;
const DAY = 86_400_000;

type CartOwner = { userId: string | null };

const variantSelect = {
  id: true,
  productId: true,
  price: true,
  stock: true,
} as const;

async function readGuestToken() {
  return (await cookies()).get(CART_COOKIE)?.value ?? null;
}

async function setGuestToken(token: string) {
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_CART_DAYS * 24 * 60 * 60,
  });
}

async function clearGuestToken() {
  (await cookies()).delete(CART_COOKIE);
}

/** Moves a guest cart's lines into the user's cart (clamped to stock) and deletes it. */
async function mergeGuestCart(userId: string, token: string) {
  const guest = await db.cart.findUnique({
    where: { token },
    include: { items: { include: { variant: { select: variantSelect } } } },
  });
  await clearGuestToken();
  if (!guest) return;

  await db.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      include: { items: true },
    });
    for (const line of guest.items) {
      const existing = cart.items.find(
        (item) => item.variantId === line.variantId,
      );
      const quantity = Math.min(
        (existing?.quantity ?? 0) + line.quantity,
        line.variant.stock,
        MAX_QUANTITY_PER_LINE,
      );
      if (quantity <= 0) continue;
      await tx.cartItem.upsert({
        where: {
          cartId_variantId: { cartId: cart.id, variantId: line.variantId },
        },
        create: { cartId: cart.id, variantId: line.variantId, quantity },
        update: { quantity },
      });
    }
    await tx.cart.delete({ where: { id: guest.id } });
  });
}

/**
 * The owner's cart id. With `create`, a missing cart is created (and a guest
 * gets a cookie); without it, `null` means "no cart yet".
 */
async function findCartId(
  { userId }: CartOwner,
  { create }: { create: boolean },
): Promise<string | null> {
  const token = await readGuestToken();

  if (userId) {
    if (token) await mergeGuestCart(userId, token);
    if (!create)
      return (await db.cart.findUnique({ where: { userId } }))?.id ?? null;
    const cart = await db.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
    return cart.id;
  }

  if (token) {
    const cart = await db.cart.findUnique({ where: { token } });
    if (cart) return cart.id;
  }
  if (!create) return null;

  // Opportunistic cleanup: guest carts past their expiry are never read again.
  await db.cart.deleteMany({
    where: { userId: null, expiresAt: { lt: new Date() } },
  });

  const fresh = crypto.randomUUID();
  const cart = await db.cart.create({
    data: {
      token: fresh,
      expiresAt: new Date(Date.now() + GUEST_CART_DAYS * DAY),
    },
  });
  await setGuestToken(fresh);
  return cart.id;
}

/**
 * Cart lines joined with the catalogue. Lines for products that are no
 * longer sold simply drop out.
 */
async function loadCart(cartId: string | null): Promise<Cart> {
  if (!cartId) return { items: [], count: 0, subtotal: 0 };

  const [lines, catalog] = await Promise.all([
    db.cartItem.findMany({
      where: { cartId },
      include: { variant: { select: variantSelect } },
      orderBy: { createdAt: "asc" },
    }),
    getProducts(),
  ]);
  const products = new Map(catalog.map((product) => [product.id, product]));

  const items = lines.flatMap((line): CartItem[] => {
    const product = products.get(line.variant.productId);
    if (!product) return [];
    const variant = hasVariants(product)
      ? product.variants.find((entry) => entry.id === line.variantId)
      : undefined;
    if (hasVariants(product) && !variant) return [];
    const item: CartItem = {
      productId: product.id,
      quantity: line.quantity,
      product,
      unitPrice: line.variant.price,
      lineTotal: line.variant.price * line.quantity,
    };
    if (variant) {
      item.variantId = variant.id;
      item.variant = variant;
    }
    return [item];
  });

  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
  };
}

/**
 * The variant row a line refers to: the given variant (which must belong to
 * the product), or the product's default variant for products without options.
 */
async function resolveVariant(productId: string, variantId?: string) {
  const product = await db.product.findFirst({
    where: { id: productId, status: "active" },
    select: {
      _count: { select: { options: true } },
      variants: {
        where: { isActive: true, ...(variantId ? { id: variantId } : {}) },
        orderBy: [{ isDefault: "desc" }, { position: "asc" }],
        select: variantSelect,
        take: 1,
      },
    },
  });
  if (!product) return null;
  // Products with options need an explicit choice.
  if (product._count.options > 0 && !variantId) return null;
  return product.variants[0] ?? null;
}

export { findCartId, loadCart, resolveVariant };
