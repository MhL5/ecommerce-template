/**
 * Turns the demo data in `./data` into database rows.
 *
 * Pure and deterministic apart from password hashing: ids come from `seedId`,
 * so the same rows are produced on every run. `seed.ts` inserts them.
 */
import { hashPassword } from "better-auth/crypto";

import type { Prisma } from "../generated/client";
import { categories } from "./data/categories";
import { customerReviews } from "./data/customer-reviews";
import { discountCodes } from "./data/discount-codes";
import { seedOrders } from "./data/orders";
import { products } from "./data/products";
import { buildReviews } from "./data/reviews";
import { shippingMethods } from "./data/shipping-methods";
import { demoShoppers, seedUsers } from "./data/users";
import { seedId, slugify } from "./ids";
import type { OrderAddress, OrderStatus, Product } from "./types";

const productId = (id: string) => seedId(`product:${id}`);
const variantId = (id: string) => seedId(`variant:${id}`);

/** The variant an order line without a `variantId` points at. */
function defaultVariantId(product: Product) {
  return variantId(product.variants?.[0]?.id ?? `${product.id}:default`);
}

function buildCatalog() {
  const categoryRows: Prisma.CategoryCreateManyInput[] = categories.map(
    (category, position) => ({
      id: seedId(`category:${category.id}`),
      slug: category.id,
      name: category.name,
      description: category.description,
      image: category.image,
      position,
    }),
  );

  const brandNames = [...new Set(products.map((p) => p.brand))].sort();
  const brandRows: Prisma.BrandCreateManyInput[] = brandNames.map((name) => ({
    id: seedId(`brand:${slugify(name)}`),
    slug: slugify(name),
    name,
  }));

  const productRows: Prisma.ProductCreateManyInput[] = [];
  const imageRows: Prisma.ProductImageCreateManyInput[] = [];
  const optionRows: Prisma.ProductOptionCreateManyInput[] = [];
  const optionValueRows: Prisma.ProductOptionValueCreateManyInput[] = [];
  const variantRows: Prisma.ProductVariantCreateManyInput[] = [];
  const variantOptionRows: Prisma.ProductVariantOptionValueCreateManyInput[] =
    [];

  for (const p of products) {
    const id = productId(p.id);
    const createdAt = new Date(p.createdAt);

    productRows.push({
      id,
      slug: p.slug,
      name: p.name,
      brandId: seedId(`brand:${slugify(p.brand)}`),
      categoryId: seedId(`category:${p.categoryId}`),
      description: p.description,
      highlights: p.highlights,
      tags: p.tags,
      status: "active",
      featured: p.featured,
      // The demo aggregate stands for many more reviews than are seeded as
      // rows; published shopper reviews are folded in by `buildSeed`.
      ratingAverage: p.rating.toFixed(2),
      reviewCount: p.reviewCount,
      publishedAt: createdAt,
      createdAt,
      updatedAt: createdAt,
    });

    p.images.forEach((url, position) =>
      imageRows.push({
        id: seedId(`image:${p.id}:${position}`),
        productId: id,
        url,
        alt: position === 0 ? p.name : `${p.name}, view ${position + 1}`,
        position,
      }),
    );

    if (!p.options?.length || !p.variants?.length) {
      variantRows.push({
        id: defaultVariantId(p),
        productId: id,
        sku: `NS-${p.id.toUpperCase()}`,
        title: "",
        price: p.price,
        compareAtPrice: p.compareAtPrice ?? null,
        stock: p.stock,
        isDefault: true,
        createdAt,
        updatedAt: createdAt,
      });
      continue;
    }

    // Value ids by option index, then value.
    const valueIds = p.options.map((option, position) => {
      const optionId = seedId(`option:${p.id}:${option.name}`);
      optionRows.push({
        id: optionId,
        productId: id,
        name: option.name,
        position,
      });
      return {
        optionId,
        values: new Map(
          option.values.map((value, valuePosition) => {
            const valueId = seedId(
              `option-value:${p.id}:${option.name}:${value.value}`,
            );
            optionValueRows.push({
              id: valueId,
              optionId,
              value: value.value,
              swatch: value.swatch ?? null,
              position: valuePosition,
            });
            return [value.value, valueId];
          }),
        ),
      };
    });

    p.variants.forEach((variant, position) => {
      const rowId = variantId(variant.id);
      variantRows.push({
        id: rowId,
        productId: id,
        sku: variant.sku,
        title: variant.title,
        price: p.price,
        compareAtPrice: p.compareAtPrice ?? null,
        stock: variant.stock,
        isDefault: false,
        position,
        createdAt,
        updatedAt: createdAt,
      });
      variant.values.forEach((value, optionIndex) => {
        const option = valueIds[optionIndex]!;
        variantOptionRows.push({
          variantId: rowId,
          optionId: option.optionId,
          optionValueId: option.values.get(value)!,
        });
      });
    });
  }

  return {
    categoryRows,
    brandRows,
    productRows,
    imageRows,
    optionRows,
    optionValueRows,
    variantRows,
    variantOptionRows,
  };
}

/** Free-form `specs` become text attributes ("Battery life", "Weight", …). */
function buildAttributes() {
  const labels = [
    ...new Set(products.flatMap((p) => p.specs.map((s) => s.label))),
  ];
  const attributeRows: Prisma.AttributeCreateManyInput[] = labels.map(
    (name, position) => ({
      id: seedId(`attribute:${slugify(name)}`),
      slug: slugify(name),
      name,
      type: "text",
      position,
    }),
  );

  const valueRows: Prisma.ProductAttributeValueCreateManyInput[] = [];
  const categoryLinks = new Map<
    string,
    Prisma.CategoryAttributeCreateManyInput
  >();

  for (const p of products) {
    const seen = new Set<string>();
    p.specs.forEach((spec, position) => {
      const slug = slugify(spec.label);
      if (seen.has(slug)) return;
      seen.add(slug);
      const attributeId = seedId(`attribute:${slug}`);
      valueRows.push({
        id: seedId(`attribute-value:${p.id}:${slug}`),
        productId: productId(p.id),
        attributeId,
        valueText: spec.value,
        position,
      });
      const key = `${p.categoryId}:${slug}`;
      if (!categoryLinks.has(key))
        categoryLinks.set(key, {
          categoryId: seedId(`category:${p.categoryId}`),
          attributeId,
          position: categoryLinks.size,
        });
    });
  }

  return {
    attributeRows,
    valueRows,
    categoryAttributeRows: [...categoryLinks.values()],
  };
}

/** Generated catalogue reviews plus the shoppers' reviews awaiting moderation. */
function buildReviewRows(
  userNames: Map<string, string>,
): Prisma.ReviewCreateManyInput[] {
  const generated = products.flatMap((p) =>
    buildReviews(p).map((review): Prisma.ReviewCreateManyInput => {
      const date = new Date(review.date);
      return {
        id: seedId(`review:${p.id}:${review.id}`),
        productId: productId(p.id),
        authorName: review.author,
        rating: review.rating,
        title: review.title,
        body: review.body,
        status: "published",
        isVerifiedPurchase: true,
        createdAt: date,
        updatedAt: date,
      };
    }),
  );

  const fromShoppers = customerReviews.map(
    (review): Prisma.ReviewCreateManyInput => {
      const date = new Date(review.date);
      return {
        id: seedId(`review:${review.id}`),
        productId: productId(review.productId),
        userId: userNames.has(review.userId) ? review.userId : null,
        authorName: review.author,
        rating: review.rating,
        title: review.title,
        body: review.body,
        status: review.status,
        isVerifiedPurchase: review.isVerifiedPurchase,
        createdAt: date,
        updatedAt: date,
      };
    },
  );

  return [...generated, ...fromShoppers];
}

function buildCheckoutConfig() {
  const discountRows: Prisma.DiscountCreateManyInput[] = discountCodes.map(
    (code) => ({
      id: seedId(`discount:${code.code}`),
      code: code.code,
      description: code.description,
      kind: code.kind === "free-shipping" ? "free_shipping" : code.kind,
      value: code.value,
      minSubtotal: code.minSubtotal ?? null,
      startsAt: code.startsAt ? new Date(code.startsAt) : null,
      endsAt: code.endsAt ? new Date(code.endsAt) : null,
      usageLimit: code.usageLimit,
      isActive: code.isActive,
      createdAt: new Date(code.createdAt),
    }),
  );

  const shippingRows: Prisma.ShippingMethodCreateManyInput[] =
    shippingMethods.map((method, position) => ({
      id: seedId(`shipping:${method.code}`),
      code: method.code,
      name: method.name,
      description: method.description,
      price: method.price,
      freeOverSubtotal: method.freeOverSubtotal,
      minDeliveryDays: method.minDeliveryDays,
      maxDeliveryDays: method.maxDeliveryDays,
      position,
    }));

  return { discountRows, shippingRows };
}

/**
 * Users, plus a Better Auth credential account (hashed password) for each one
 * that has a demo password. Roles follow Better Auth's admin plugin.
 */
async function buildUsers() {
  const userRows: Prisma.UserCreateManyInput[] = [];
  const accountRows: Prisma.AccountCreateManyInput[] = [];

  for (const user of seedUsers) {
    const createdAt = new Date(user.createdAt);
    userRows.push({
      id: user.id,
      name: user.name,
      email: user.email,
      // Email is a profile field only; it is never verified.
      emailVerified: false,
      phoneNumber: user.mobile,
      phoneNumberVerified: true,
      role: user.role === "admin" ? "admin" : "user",
      createdAt,
      updatedAt: createdAt,
    });
    if (user.password)
      accountRows.push({
        id: seedId(`account:${user.id}`),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: await hashPassword(user.password),
        createdAt,
        updatedAt: createdAt,
      });
  }

  return { userRows, accountRows };
}

function buildAddresses(): Prisma.AddressCreateManyInput[] {
  return demoShoppers.map((shopper) => ({
    id: seedId(`address:${shopper.id}`),
    userId: shopper.id,
    label: "Home",
    recipientName: shopper.name,
    ...shopper.address,
    isDefaultShipping: true,
    isDefaultBilling: true,
  }));
}

/** Address snapshot as stored on `order.shipping_address`. */
function toDbAddress(address: OrderAddress) {
  return {
    recipientName: address.recipientName,
    recipientMobile: address.recipientMobile,
    province: address.province,
    city: address.city,
    streetAddress: address.streetAddress,
    postalCode: address.postalCode,
  };
}

const HOUR = 3_600_000;

/** A made-up Post-style Tracking Code, stable per order number. */
function seedTrackingCode(orderNumber: string) {
  const digits = [...orderNumber].reduce(
    (sum, char, index) => (sum * 31 + char.charCodeAt(0) * (index + 1)) % 1e10,
    7,
  );
  return String(digits).padStart(10, "0") + "IR";
}

/** Timeline that leads to the order's current status. */
function statusTimeline(
  status: OrderStatus,
  placed: Date,
  trackingCode: string,
) {
  const at = (hours: number) => new Date(placed.getTime() + hours * HOUR);
  const events: { status: OrderStatus; createdAt: Date; note?: string }[] = [
    { status: "processing", createdAt: placed, note: "Order placed" },
  ];
  if (status === "cancelled")
    events.push({ status, createdAt: at(3), note: "Cancelled and restocked" });
  if (status === "shipped" || status === "delivered")
    events.push({
      status: "shipped",
      createdAt: at(26),
      note: `Tracking code ${trackingCode} (Post)`,
    });
  if (status === "delivered")
    events.push({ status: "delivered", createdAt: at(26 + 72) });
  return events;
}

function buildOrders(catalog: ReturnType<typeof buildCatalog>) {
  const variants = new Map(catalog.variantRows.map((v) => [v.id!, v]));
  const optionNames = new Map(catalog.optionRows.map((o) => [o.id!, o.name]));
  const optionValues = new Map(
    catalog.optionValueRows.map((v) => [v.id!, v.value]),
  );
  const methodName = new Map(shippingMethods.map((m) => [m.code, m.name]));

  const orderRows: Prisma.OrderCreateManyInput[] = [];
  const itemRows: Prisma.OrderItemCreateManyInput[] = [];
  const eventRows: Prisma.OrderStatusEventCreateManyInput[] = [];
  const paymentRows: Prisma.PaymentCreateManyInput[] = [];
  const redemptionRows: Prisma.DiscountRedemptionCreateManyInput[] = [];

  for (const order of seedOrders) {
    const id = seedId(`order:${order.id}`);
    const placed = new Date(order.createdAt);
    const shipped = order.status === "shipped" || order.status === "delivered";
    const trackingCode = seedTrackingCode(order.number);
    const timeline = statusTimeline(order.status, placed, trackingCode);
    const updatedAt = timeline.at(-1)!.createdAt;
    const discountId = order.discountCode
      ? seedId(`discount:${order.discountCode}`)
      : null;

    orderRows.push({
      id,
      number: order.number,
      userId: order.userId,
      email: order.email,
      status: order.status,
      paymentStatus: order.status === "cancelled" ? "refunded" : "paid",
      subtotal: order.totals.subtotal,
      discountTotal: order.totals.discount,
      shippingTotal: order.totals.shipping,
      total: order.totals.total,
      discountId,
      discountCode: order.discountCode ?? null,
      shippingMethodId: seedId(`shipping:${order.shippingMethod}`),
      shippingMethodName: methodName.get(order.shippingMethod) ?? "Standard",
      shippingAddress: toDbAddress(order.shippingAddress),
      cancelledAt: order.status === "cancelled" ? updatedAt : null,
      trackingCode: shipped ? trackingCode : null,
      deliveryCompany: shipped ? "Post" : null,
      createdAt: placed,
      updatedAt,
    });

    order.items.forEach((line, index) => {
      const product = products.find((p) => p.id === line.productId);
      const lineVariantId = line.variantId
        ? variantId(line.variantId)
        : product
          ? defaultVariantId(product)
          : null;
      const variant = lineVariantId ? variants.get(lineVariantId) : undefined;
      const options = catalog.variantOptionRows
        .filter((row) => row.variantId === lineVariantId)
        .map((row) => ({
          name: optionNames.get(row.optionId) ?? "",
          value: optionValues.get(row.optionValueId) ?? "",
        }));
      itemRows.push({
        id: seedId(`order-item:${order.id}:${index}`),
        orderId: id,
        productId: productId(line.productId),
        variantId: lineVariantId,
        productName: line.name,
        productSlug: line.slug,
        brandName: line.brand,
        variantTitle: variant?.title ?? "",
        options,
        sku: variant?.sku ?? null,
        image: line.image,
        unitPrice: line.price,
        quantity: line.quantity,
        lineTotal: line.price * line.quantity,
        createdAt: placed,
      });
    });

    timeline.forEach((event, index) =>
      eventRows.push({
        id: seedId(`order-event:${order.id}:${index}`),
        orderId: id,
        status: event.status,
        note: event.note ?? null,
        createdAt: event.createdAt,
      }),
    );

    paymentRows.push({
      id: seedId(`payment:${order.id}`),
      orderId: id,
      provider: "mock",
      providerReference: `mock_${order.number}`,
      status: order.status === "cancelled" ? "refunded" : "paid",
      amount: order.totals.total,
      refundedAmount: order.status === "cancelled" ? order.totals.total : 0,
      cardBrand: order.payment.brand,
      cardLast4: order.payment.last4,
      createdAt: placed,
      updatedAt,
    });

    // Cancelling an order deletes its redemption (see `changeOrderStatus`).
    if (discountId && order.status !== "cancelled")
      redemptionRows.push({
        id: seedId(`redemption:${order.id}`),
        discountId,
        orderId: id,
        userId: order.userId,
        email: order.email,
        amount: order.totals.discount,
        createdAt: placed,
      });
  }

  return { orderRows, itemRows, eventRows, paymentRows, redemptionRows };
}

async function buildSeed() {
  const catalog = buildCatalog();
  const attributes = buildAttributes();
  const checkout = buildCheckoutConfig();
  const users = await buildUsers();
  const userNames = new Map(users.userRows.map((u) => [u.id!, u.name]));
  const orders = buildOrders(catalog);

  // Cached redemption counts on each code (cancelled orders have none).
  for (const row of checkout.discountRows)
    row.usedCount = orders.redemptionRows.filter(
      (r) => r.discountId === row.id,
    ).length;

  // Fold published shopper reviews into their product's cached rating, the
  // same way the API does when a review is published.
  for (const review of customerReviews) {
    if (review.status !== "published") continue;
    const row = catalog.productRows.find(
      (p) => p.id === productId(review.productId),
    )!;
    const count = row.reviewCount ?? 0;
    const average = Number(row.ratingAverage ?? 0);
    row.reviewCount = count + 1;
    row.ratingAverage = (
      (average * count + review.rating) /
      (count + 1)
    ).toFixed(2);
  }

  return {
    ...catalog,
    ...attributes,
    ...checkout,
    ...users,
    reviewRows: buildReviewRows(userNames),
    addressRows: buildAddresses(),
    ...orders,
  };
}

type SeedData = Awaited<ReturnType<typeof buildSeed>>;

export { buildSeed, type SeedData };
