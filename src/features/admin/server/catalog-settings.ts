import type {
  AdminBrand,
  AdminBrandInput,
  AdminCategory,
  AdminCategoryInput,
  AdminShippingMethod,
  AdminShippingMethodInput,
} from "@/features/admin/types";
import {
  type MoveDirection,
  moveItem,
  positionUpdates,
} from "@/features/admin/utils/reorder";
import { db } from "@/prisma/db";
import { Prisma } from "@/prisma/generated/client";

/**
 * Categories, brands and Shipping Methods for the admin. Results are plain
 * unions; the procedures in `admin/api/catalog-settings.ts` turn the
 * failures into oRPC errors.
 */

type Failure =
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "taken"; by: string }
  | { ok: false; reason: "in-use"; count: number }
  | { ok: false; reason: "last-active" };

type Result<T> = { ok: true; value: T } | Failure;

const notFound = { ok: false, reason: "not-found" } as const;

/** Another writer took the slug/code between our check and the write. */
function isUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/** Products the admin still sees; deleted (archived) ones don't block. */
const liveProducts = {
  _count: { select: { products: { where: { status: { not: "archived" } } } } },
} as const;

/** Writes the positions that move `id` one place, in one transaction. */
async function move(
  rows: { id: string; position: number }[],
  id: string,
  direction: MoveDirection,
  write: (id: string, position: number) => Promise<unknown>,
) {
  if (!rows.some((row) => row.id === id)) return false;
  const order = moveItem(
    rows.map((row) => row.id),
    id,
    direction,
  );
  for (const update of positionUpdates(rows, order))
    await write(update.id, update.position);
  return true;
}

// Categories

type CategoryRow = Prisma.CategoryGetPayload<{ include: typeof liveProducts }>;

function toAdminCategory(row: CategoryRow): AdminCategory {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    image: row.image ?? "",
    isActive: row.isActive,
    position: row.position,
    productCount: row._count.products,
  };
}

const categoryOrder = [
  { position: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.CategoryOrderByWithRelationInput[];

/** Every category in shop order. */
async function listCategories() {
  const rows = await db.category.findMany({
    orderBy: categoryOrder,
    include: liveProducts,
  });
  return rows.map(toAdminCategory);
}

/** Creates a category at the end of the list, or updates one when `id` is set. */
async function saveCategory(
  fields: AdminCategoryInput,
  id?: string,
): Promise<Result<AdminCategory>> {
  const clash = await db.category.findUnique({
    where: { slug: fields.slug },
    select: { id: true, name: true },
  });
  if (clash && clash.id !== id)
    return { ok: false, reason: "taken", by: clash.name };

  const data = {
    ...fields,
    description: fields.description || null,
    image: fields.image || null,
  };
  try {
    if (!id) {
      const last = await db.category.aggregate({ _max: { position: true } });
      const row = await db.category.create({
        data: { ...data, position: (last._max.position ?? -1) + 1 },
        include: liveProducts,
      });
      return { ok: true, value: toAdminCategory(row) };
    }
    if ((await db.category.count({ where: { id } })) === 0) return notFound;
    const row = await db.category.update({
      where: { id },
      data,
      include: liveProducts,
    });
    return { ok: true, value: toAdminCategory(row) };
  } catch (error) {
    if (isUniqueViolation(error))
      return { ok: false, reason: "taken", by: "another category" };
    throw error;
  }
}

async function moveCategory(id: string, direction: MoveDirection) {
  return db.$transaction(async (tx) =>
    move(
      await tx.category.findMany({
        orderBy: categoryOrder,
        select: { id: true, position: true },
      }),
      id,
      direction,
      (id, position) =>
        tx.category.update({ where: { id }, data: { position } }),
    ),
  );
}

/** Only categories without products can go; deleted products lose the link. */
async function deleteCategory(id: string): Promise<Result<null>> {
  const row = await db.category.findUnique({
    where: { id },
    include: liveProducts,
  });
  if (!row) return notFound;
  if (row._count.products > 0)
    return { ok: false, reason: "in-use", count: row._count.products };
  await db.category.delete({ where: { id } });
  return { ok: true, value: null };
}

// Brands

type BrandRow = Prisma.BrandGetPayload<{ include: typeof liveProducts }>;

function toAdminBrand(row: BrandRow): AdminBrand {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    logo: row.logo ?? "",
    productCount: row._count.products,
  };
}

/** Every brand, A–Z. */
async function listBrands() {
  const rows = await db.brand.findMany({
    orderBy: { name: "asc" },
    include: liveProducts,
  });
  return rows.map(toAdminBrand);
}

async function saveBrand(
  fields: AdminBrandInput,
  id?: string,
): Promise<Result<AdminBrand>> {
  const clash = await db.brand.findUnique({
    where: { slug: fields.slug },
    select: { id: true, name: true },
  });
  if (clash && clash.id !== id)
    return { ok: false, reason: "taken", by: clash.name };

  const data = {
    ...fields,
    description: fields.description || null,
    logo: fields.logo || null,
  };
  try {
    if (!id) {
      const row = await db.brand.create({ data, include: liveProducts });
      return { ok: true, value: toAdminBrand(row) };
    }
    if ((await db.brand.count({ where: { id } })) === 0) return notFound;
    const row = await db.brand.update({
      where: { id },
      data,
      include: liveProducts,
    });
    return { ok: true, value: toAdminBrand(row) };
  } catch (error) {
    if (isUniqueViolation(error))
      return { ok: false, reason: "taken", by: "another brand" };
    throw error;
  }
}

/** Only brands without products can go; deleted products lose the link. */
async function deleteBrand(id: string): Promise<Result<null>> {
  const row = await db.brand.findUnique({
    where: { id },
    include: liveProducts,
  });
  if (!row) return notFound;
  if (row._count.products > 0)
    return { ok: false, reason: "in-use", count: row._count.products };
  await db.brand.delete({ where: { id } });
  return { ok: true, value: null };
}

// Shipping Methods

const withOrders = { _count: { select: { orders: true } } } as const;

type ShippingMethodRow = Prisma.ShippingMethodGetPayload<{
  include: typeof withOrders;
}>;

function toAdminShippingMethod(row: ShippingMethodRow): AdminShippingMethod {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description ?? "",
    price: row.price,
    freeOverSubtotal: row.freeOverSubtotal,
    minDeliveryDays: row.minDeliveryDays,
    maxDeliveryDays: row.maxDeliveryDays,
    isActive: row.isActive,
    position: row.position,
    orderCount: row._count.orders,
  };
}

const shippingOrder = [
  { position: "asc" },
  { createdAt: "asc" },
] satisfies Prisma.ShippingMethodOrderByWithRelationInput[];

/** Every Shipping Method in checkout order, including inactive ones. */
async function listShippingMethods() {
  const rows = await db.shippingMethod.findMany({
    orderBy: shippingOrder,
    include: withOrders,
  });
  return rows.map(toAdminShippingMethod);
}

/** Checkout needs at least one active method; true when `id` is the last. */
async function isLastActive(id: string) {
  const active = await db.shippingMethod.findMany({
    where: { isActive: true },
    select: { id: true },
    take: 2,
  });
  return active.length === 1 && active[0]?.id === id;
}

/**
 * Creates a method at the end of the list, or updates one when `id` is set.
 * The code is the stable key checkout uses, so an update keeps the old one.
 */
async function saveShippingMethod(
  fields: AdminShippingMethodInput,
  id?: string,
): Promise<Result<AdminShippingMethod>> {
  const { code, ...data } = fields;
  try {
    if (!id) {
      const clash = await db.shippingMethod.findUnique({
        where: { code },
        select: { name: true },
      });
      if (clash) return { ok: false, reason: "taken", by: clash.name };
      const last = await db.shippingMethod.aggregate({
        _max: { position: true },
      });
      const row = await db.shippingMethod.create({
        data: {
          ...data,
          code,
          description: data.description || null,
          position: (last._max.position ?? -1) + 1,
        },
        include: withOrders,
      });
      return { ok: true, value: toAdminShippingMethod(row) };
    }

    const existing = await db.shippingMethod.findUnique({
      where: { id },
      select: { isActive: true },
    });
    if (!existing) return notFound;
    if (existing.isActive && !data.isActive && (await isLastActive(id)))
      return { ok: false, reason: "last-active" };
    const row = await db.shippingMethod.update({
      where: { id },
      data: { ...data, description: data.description || null },
      include: withOrders,
    });
    return { ok: true, value: toAdminShippingMethod(row) };
  } catch (error) {
    if (isUniqueViolation(error))
      return { ok: false, reason: "taken", by: "another method" };
    throw error;
  }
}

async function setShippingMethodActive(
  id: string,
  isActive: boolean,
): Promise<Result<AdminShippingMethod>> {
  if (!isActive && (await isLastActive(id)))
    return { ok: false, reason: "last-active" };
  const updated = await db.shippingMethod.updateManyAndReturn({
    where: { id },
    data: { isActive },
    select: { id: true },
  });
  if (!updated[0]) return notFound;
  const row = await db.shippingMethod.findUniqueOrThrow({
    where: { id },
    include: withOrders,
  });
  return { ok: true, value: toAdminShippingMethod(row) };
}

async function moveShippingMethod(id: string, direction: MoveDirection) {
  return db.$transaction(async (tx) =>
    move(
      await tx.shippingMethod.findMany({
        orderBy: shippingOrder,
        select: { id: true, position: true },
      }),
      id,
      direction,
      (id, position) =>
        tx.shippingMethod.update({ where: { id }, data: { position } }),
    ),
  );
}

/**
 * Deletes a method no Order used. One that Orders point at is deactivated
 * instead, so those Orders keep their link (`deleted: false`).
 */
async function deleteShippingMethod(
  id: string,
): Promise<Result<{ deleted: boolean }>> {
  const row = await db.shippingMethod.findUnique({
    where: { id },
    include: withOrders,
  });
  if (!row) return notFound;
  if (row.isActive && (await isLastActive(id)))
    return { ok: false, reason: "last-active" };
  if (row._count.orders > 0) {
    await db.shippingMethod.update({
      where: { id },
      data: { isActive: false },
    });
    return { ok: true, value: { deleted: false } };
  }
  await db.shippingMethod.delete({ where: { id } });
  return { ok: true, value: { deleted: true } };
}

export {
  deleteBrand,
  deleteCategory,
  deleteShippingMethod,
  listBrands,
  listCategories,
  listShippingMethods,
  moveCategory,
  moveShippingMethod,
  saveBrand,
  saveCategory,
  saveShippingMethod,
  setShippingMethodActive,
  type Failure,
};
