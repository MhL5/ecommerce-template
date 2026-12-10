import { toAdminImage } from "@/features/admin/server/product-images";
import type { AdminProduct } from "@/features/admin/types";
import { toAttributeValueInputs } from "@/features/admin/utils/attribute-values";
import {
  combinationKey,
  matchRows,
  planVariants,
  variantTitle,
} from "@/features/admin/utils/variants";
import { productInclude, toProduct } from "@/features/products/server/mappers";
import type { Prisma } from "@/prisma/generated/client";

/** An Option as the admin saves it; `id`s keep existing rows through renames. */
type OptionInput = {
  id?: string | undefined;
  name: string;
  values: { id?: string | undefined; value: string }[];
};

/** One Variant per combination, given by its value names in option order. */
type VariantInput = {
  values: string[];
  sku: string | null;
  /** Whole Toman. */
  price: number;
  /** Whole Toman, above `price`, or `null` when not on sale. */
  compareAtPrice: number | null;
  stock: number;
  isActive: boolean;
};

/** A save the admin can fix, e.g. a SKU another Variant already uses. */
class VariantSaveError extends Error {}

/** `productInclude`, but with removed Options and deactivated Variants too. */
const adminProductInclude = {
  ...productInclude,
  options: {
    orderBy: { position: "asc" },
    include: { values: { orderBy: { position: "asc" } } },
  },
  variants: {
    orderBy: { position: "asc" },
    include: { optionValues: { include: { value: true } } },
  },
} satisfies Prisma.ProductInclude;

type AdminProductRow = Prisma.ProductGetPayload<{
  include: typeof adminProductInclude;
}>;

function toAdminProduct(row: AdminProductRow): AdminProduct {
  const shop = toProduct({
    ...row,
    options: row.options
      .filter((option) => option.isActive)
      .map((option) => ({
        ...option,
        values: option.values.filter((value) => value.isActive),
      })),
    variants: row.variants.filter((variant) => variant.isActive),
  });
  return {
    ...shop,
    variantSetup: {
      options: row.options.map((option) => ({
        id: option.id,
        name: option.name,
        isActive: option.isActive,
        values: option.values.map((value) => ({
          id: value.id,
          value: value.value,
          isActive: value.isActive,
        })),
      })),
      variants: row.variants.map((variant) => ({
        id: variant.id,
        title: variant.title,
        valueIds: variant.optionValues.map((entry) => entry.optionValueId),
        sku: variant.sku,
        price: variant.price,
        compareAtPrice: variant.compareAtPrice,
        stock: variant.stock,
        isActive: variant.isActive,
      })),
    },
    attributeValues: toAttributeValueInputs(row.attributeValues),
    gallery: row.images.map(toAdminImage),
  };
}

type Renamable = { id: string; name: string; inUse: boolean };

/**
 * Brings one level of rows (a product's Options, or an Option's values) in
 * line with the input, and returns the row id for each input. Removed rows
 * are deleted when no Variant uses them, and deactivated otherwise.
 */
async function syncRows(
  existing: Renamable[],
  inputs: { id?: string | undefined; name: string }[],
  ops: {
    create: (name: string, position: number) => Promise<string>;
    update: (
      id: string,
      data: { name?: string; position?: number; isActive?: boolean },
    ) => Promise<unknown>;
    remove: (id: string) => Promise<unknown>;
  },
) {
  const matches = matchRows(existing, inputs);
  const kept = new Set(matches.filter(Boolean));
  const wanted = new Set(inputs.map((input) => input.name));

  for (const row of existing) {
    if (kept.has(row.id)) continue;
    if (!row.inUse) await ops.remove(row.id);
    // Keep the name free for the row being renamed to it.
    else if (wanted.has(row.name))
      await ops.update(row.id, {
        name: `${row.name} (removed ${row.id.slice(0, 8)})`,
        isActive: false,
      });
    else await ops.update(row.id, { isActive: false });
  }

  // Names are unique, so renames go through a placeholder (handles swaps).
  const current = new Map(existing.map((row) => [row.id, row.name]));
  const renamed = matches.flatMap((id, index) =>
    id && current.get(id) !== inputs[index]!.name ? [id] : [],
  );
  for (const id of renamed) await ops.update(id, { name: `~renaming ${id}` });

  const ids: string[] = [];
  for (const [position, input] of inputs.entries()) {
    const id = matches[position];
    if (id) {
      await ops.update(id, { name: input.name, position, isActive: true });
      ids.push(id);
    } else ids.push(await ops.create(input.name, position));
  }
  return ids;
}

/**
 * Saves a product's Options and the Variant for each of their combinations
 * (or its single Default Variant when there are none). Variants whose
 * combination still exists keep their row; the rest are deactivated, never
 * deleted, because Order items point at them.
 *
 * Expects `variants` to cover every combination once (see
 * `combinationProblem`). Throws `VariantSaveError` for a SKU in use elsewhere.
 */
async function saveVariants(
  tx: Prisma.TransactionClient,
  productId: string,
  options: OptionInput[],
  variants: VariantInput[],
) {
  const existingOptions = await tx.productOption.findMany({
    where: { productId },
    include: {
      _count: { select: { variantValues: true } },
      values: { include: { _count: { select: { variantValues: true } } } },
    },
  });

  const optionIds = await syncRows(
    existingOptions.map((option) => ({
      id: option.id,
      name: option.name,
      inUse: option._count.variantValues > 0,
    })),
    options,
    {
      create: async (name, position) =>
        (await tx.productOption.create({ data: { productId, name, position } }))
          .id,
      update: (id, data) => tx.productOption.update({ where: { id }, data }),
      remove: (id) => tx.productOption.delete({ where: { id } }),
    },
  );

  // Value ids per option, by name.
  const valueIds: Map<string, string>[] = [];
  for (const [index, option] of options.entries()) {
    const optionId = optionIds[index]!;
    const existingValues =
      existingOptions.find((row) => row.id === optionId)?.values ?? [];
    const ids = await syncRows(
      existingValues.map((value) => ({
        id: value.id,
        name: value.value,
        inUse: value._count.variantValues > 0,
      })),
      option.values.map((value) => ({ id: value.id, name: value.value })),
      {
        create: async (value, position) =>
          (
            await tx.productOptionValue.create({
              data: { optionId, value, position },
            })
          ).id,
        update: (id, { name, ...data }) =>
          tx.productOptionValue.update({
            where: { id },
            data: { ...data, ...(name !== undefined ? { value: name } : {}) },
          }),
        remove: (id) => tx.productOptionValue.delete({ where: { id } }),
      },
    );
    valueIds.push(
      new Map(option.values.map((value, i) => [value.value, ids[i]!])),
    );
  }

  const existingVariants = await tx.productVariant.findMany({
    where: { productId },
    select: {
      id: true,
      sku: true,
      isActive: true,
      optionValues: { select: { optionValueId: true } },
    },
  });
  const plan = planVariants(
    options.map((_, index) => [...valueIds[index]!.values()]),
    existingVariants.map((variant) => ({
      id: variant.id,
      isActive: variant.isActive,
      valueKeys: variant.optionValues.map((entry) => entry.optionValueId),
    })),
  );

  const inputByKey = new Map(
    variants.map((variant) => [
      combinationKey(
        variant.values.map((value, index) => valueIds[index]!.get(value) ?? ""),
      ),
      variant,
    ]),
  );
  const rows = plan.combinations.map((combo) => {
    const input = inputByKey.get(combinationKey(combo.valueKeys));
    if (!input) throw new Error("Variants must cover every combination");
    return { ...combo, input };
  });

  await checkSkus(tx, productId, rows);

  // A Default Variant only exists for the empty combination.
  await tx.productVariant.updateMany({
    where: { productId, isDefault: true, optionValues: { some: {} } },
    data: { isDefault: false },
  });

  const deactivated = [
    ...plan.deactivate,
    ...rows.flatMap((row) =>
      row.variantId && !row.input.isActive ? [row.variantId] : [],
    ),
  ];
  if (plan.deactivate.length > 0)
    await tx.productVariant.updateMany({
      where: { id: { in: plan.deactivate } },
      data: { isActive: false },
    });

  // Free SKUs that move between this product's Variants before reassigning.
  const skuById = new Map(existingVariants.map((row) => [row.id, row.sku]));
  const moving = rows.flatMap((row) =>
    row.variantId &&
    skuById.get(row.variantId) &&
    skuById.get(row.variantId) !== row.input.sku
      ? [row.variantId]
      : [],
  );
  if (moving.length > 0)
    await tx.productVariant.updateMany({
      where: { id: { in: moving } },
      data: { sku: null },
    });

  for (const [position, row] of rows.entries()) {
    const names = row.input.values;
    const data = {
      title: variantTitle(names),
      sku: row.input.sku,
      price: row.input.price,
      compareAtPrice: row.input.compareAtPrice,
      stock: row.input.stock,
      isActive: row.input.isActive,
      isDefault: names.length === 0,
      position,
    };
    if (row.variantId)
      await tx.productVariant.update({ where: { id: row.variantId }, data });
    else
      await tx.productVariant.create({
        data: {
          ...data,
          productId,
          optionValues: {
            createMany: {
              data: row.valueKeys.map((optionValueId, index) => ({
                optionId: optionIds[index]!,
                optionValueId,
              })),
            },
          },
        },
      });
  }

  // Shoppers can't buy what is no longer sold.
  if (deactivated.length > 0)
    await tx.cartItem.deleteMany({ where: { variantId: { in: deactivated } } });
}

/** Rejects a SKU that a Variant this save doesn't rewrite already holds. */
async function checkSkus(
  tx: Prisma.TransactionClient,
  productId: string,
  rows: { variantId: string | null; input: VariantInput }[],
) {
  const skus = rows.flatMap((row) => (row.input.sku ? [row.input.sku] : []));
  const twice = skus.find((sku, index) => skus.indexOf(sku) !== index);
  if (twice) throw new VariantSaveError(`SKU ${twice} is used by two variants`);
  if (skus.length === 0) return;

  const rewritten = new Set(rows.map((row) => row.variantId).filter(Boolean));
  const holders = await tx.productVariant.findMany({
    where: { sku: { in: skus } },
    select: {
      id: true,
      sku: true,
      title: true,
      productId: true,
      product: { select: { name: true } },
    },
  });
  const clash = holders.find((holder) => !rewritten.has(holder.id));
  if (!clash) return;
  const owner =
    clash.productId === productId
      ? `a deactivated variant of this product${clash.title ? ` (${clash.title})` : ""}`
      : `${clash.product.name}${clash.title ? ` (${clash.title})` : ""}`;
  throw new VariantSaveError(`SKU ${clash.sku} is already used by ${owner}`);
}

export {
  adminProductInclude,
  saveVariants,
  toAdminProduct,
  VariantSaveError,
  type OptionInput,
  type VariantInput,
};
