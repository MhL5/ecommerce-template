import type {
  AdminAttribute,
  AttributeValueInput,
} from "@/features/admin/types";
import type { AttributeInput } from "@/features/admin/utils/attribute-form";
import {
  type AttributeValueRow,
  hasOptions,
  toProductAttributeRows,
} from "@/features/admin/utils/attribute-values";
import { db } from "@/prisma/db";
import type { Prisma } from "@/prisma/generated/client";

/** A save the admin can fix, e.g. a name another Attribute already has. */
class AttributeSaveError extends Error {}

/** Values on deleted (archived) Products don't count as "in use". */
const liveProduct = { product: { status: { not: "archived" as const } } };

/** Products using each Attribute, and each of its options. */
async function usage(attributeIds?: string[]) {
  const where = {
    ...liveProduct,
    ...(attributeIds ? { attributeId: { in: attributeIds } } : {}),
  };
  const [byAttribute, byOption] = await Promise.all([
    db.productAttributeValue.groupBy({
      by: ["attributeId", "productId"],
      where,
    }),
    db.productAttributeValue.groupBy({
      by: ["optionId", "productId"],
      where: { ...where, optionId: { not: null } },
    }),
  ]);
  const count = (keys: (string | null)[]) => {
    const counts = new Map<string, number>();
    for (const key of keys)
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  };
  return {
    attributes: count(byAttribute.map((row) => row.attributeId)),
    options: count(byOption.map((row) => row.optionId)),
  };
}

const attributeInclude = {
  options: { orderBy: { position: "asc" } },
} satisfies Prisma.AttributeInclude;

type AttributeRow = Prisma.AttributeGetPayload<{
  include: typeof attributeInclude;
}>;

function toAdminAttribute(
  row: AttributeRow,
  used: Awaited<ReturnType<typeof usage>>,
): AdminAttribute {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    unit: row.unit,
    isFilterable: row.isFilterable,
    productCount: used.attributes.get(row.id) ?? 0,
    options: row.options.map((option) => ({
      id: option.id,
      value: option.value,
      productCount: used.options.get(option.id) ?? 0,
    })),
  };
}

/** Every Attribute in display order, with how many Products use it. */
async function listAdminAttributes() {
  const [rows, used] = await Promise.all([
    db.attribute.findMany({
      include: attributeInclude,
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
    usage(),
  ]);
  return rows.map((row) => toAdminAttribute(row, used));
}

async function readAttribute(id: string) {
  const row = await db.attribute.findUnique({
    where: { id },
    include: attributeInclude,
  });
  return row ? toAdminAttribute(row, await usage([id])) : null;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

/** An Attribute slug no other Attribute uses. */
async function uniqueSlug(tx: Prisma.TransactionClient, name: string) {
  const base = slugify(name) || "attribute";
  const taken = new Set(
    (
      await tx.attribute.findMany({
        where: { slug: { startsWith: base } },
        select: { slug: true },
      })
    ).map((row) => row.slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

const plural = (count: number) => `${count} product${count === 1 ? "" : "s"}`;

/**
 * Creates an Attribute, or updates it when `id` is given; `null` when that
 * Attribute doesn't exist. Names are unique (ignoring case) and the slug is
 * kept through renames, so filter links keep working.
 *
 * While live Products use the Attribute its type can only widen from
 * `select` to `multiselect`, and options they use can't be removed. Throws
 * `AttributeSaveError` with a message for the admin.
 */
async function saveAttribute(input: AttributeInput & { id?: string }) {
  const { id, options, ...fields } = input;
  const data = {
    ...fields,
    unit: fields.type === "number" ? fields.unit : null,
  };
  const keepOptions = hasOptions(fields.type) ? options : [];

  const savedId = await db.$transaction(async (tx) => {
    const clash = await tx.attribute.findFirst({
      where: { name: { equals: fields.name, mode: "insensitive" } },
      select: { id: true },
    });
    if (clash && clash.id !== id)
      throw new AttributeSaveError(`${fields.name} already exists`);

    if (!id) {
      const last = await tx.attribute.aggregate({ _max: { position: true } });
      const created = await tx.attribute.create({
        data: {
          ...data,
          slug: await uniqueSlug(tx, fields.name),
          position: (last._max.position ?? -1) + 1,
          options: {
            create: keepOptions.map((option, position) => ({
              value: option.value,
              position,
            })),
          },
        },
      });
      return created.id;
    }

    const existing = await tx.attribute.findUnique({
      where: { id },
      include: attributeInclude,
    });
    if (!existing) return null;

    const usedBy = await tx.productAttributeValue.groupBy({
      by: ["productId"],
      where: { attributeId: id, ...liveProduct },
    });
    if (existing.type !== fields.type) {
      const widening =
        existing.type === "select" && fields.type === "multiselect";
      if (usedBy.length > 0 && !widening)
        throw new AttributeSaveError(
          `${existing.name} is set on ${plural(usedBy.length)}, so its type can’t change. Remove it from them first.`,
        );
      // Only values on deleted Products are left; they no longer fit.
      if (!widening)
        await tx.productAttributeValue.deleteMany({
          where: { attributeId: id },
        });
    }

    await syncOptions(tx, existing, keepOptions);
    await tx.attribute.update({ where: { id }, data });
    return id;
  });

  return savedId ? readAttribute(savedId) : null;
}

/**
 * Brings an Attribute's options in line with the input: renames by id, adds
 * new ones and removes the rest, unless a live Product uses them.
 */
async function syncOptions(
  tx: Prisma.TransactionClient,
  attribute: AttributeRow,
  options: AttributeInput["options"],
) {
  const keptIds = new Set(options.flatMap((option) => option.id ?? []));
  const removed = attribute.options.filter((option) => !keptIds.has(option.id));
  if (removed.length > 0) {
    const used = await tx.productAttributeValue.findFirst({
      where: {
        optionId: { in: removed.map((option) => option.id) },
        ...liveProduct,
      },
      select: { option: { select: { value: true } } },
    });
    if (used?.option)
      throw new AttributeSaveError(
        `${used.option.value} is set on products, so it can’t be removed. Change those products first.`,
      );
    await tx.attributeOption.deleteMany({
      where: { id: { in: removed.map((option) => option.id) } },
    });
  }

  const known = new Set(attribute.options.map((option) => option.id));
  // Values are unique per Attribute, so renames go through a placeholder.
  for (const option of options)
    if (option.id && known.has(option.id))
      await tx.attributeOption.update({
        where: { id: option.id },
        data: { value: `~renaming ${option.id}` },
      });
  for (const [position, option] of options.entries()) {
    if (option.id && known.has(option.id))
      await tx.attributeOption.update({
        where: { id: option.id },
        data: { value: option.value, position },
      });
    else
      await tx.attributeOption.create({
        data: { attributeId: attribute.id, value: option.value, position },
      });
  }
}

async function setAttributeFilterable(id: string, isFilterable: boolean) {
  const { count } = await db.attribute.updateMany({
    where: { id },
    data: { isFilterable },
  });
  return count > 0 ? readAttribute(id) : null;
}

/**
 * Deletes an Attribute that no live Product uses (values on deleted
 * Products go with it). Refuses otherwise, so a Product never loses a value
 * by surprise.
 */
async function deleteAttribute(
  id: string,
): Promise<
  | { ok: true }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "in-use"; message: string }
> {
  return db.$transaction(async (tx) => {
    const attribute = await tx.attribute.findUnique({ where: { id } });
    if (!attribute) return { ok: false, reason: "not-found" };
    const usedBy = await tx.productAttributeValue.groupBy({
      by: ["productId"],
      where: { attributeId: id, ...liveProduct },
    });
    if (usedBy.length > 0)
      return {
        ok: false,
        reason: "in-use",
        message: `${attribute.name} is set on ${plural(usedBy.length)}. Remove it from them first.`,
      };
    await tx.attribute.delete({ where: { id } });
    return { ok: true };
  });
}

/**
 * Checks a Product's Attribute values against the Attributes' types and
 * options; `rows` are ready for `replaceProductAttributeValues`.
 */
async function resolveAttributeValues(
  inputs: AttributeValueInput[],
): Promise<{ rows: AttributeValueRow[] } | { error: string }> {
  const attributes = await db.attribute.findMany({
    where: { id: { in: inputs.map((input) => input.attributeId) } },
    select: {
      id: true,
      name: true,
      type: true,
      options: { select: { id: true } },
    },
  });
  return toProductAttributeRows(inputs, attributes);
}

/** Replaces a Product's own (not per-Variant) Attribute values. */
async function replaceProductAttributeValues(
  tx: Prisma.TransactionClient,
  productId: string,
  rows: AttributeValueRow[],
) {
  await tx.productAttributeValue.deleteMany({
    where: { productId, variantId: null },
  });
  if (rows.length > 0)
    await tx.productAttributeValue.createMany({
      data: rows.map((row) => ({ ...row, productId })),
    });
}

export {
  AttributeSaveError,
  deleteAttribute,
  listAdminAttributes,
  replaceProductAttributeValues,
  resolveAttributeValues,
  saveAttribute,
  setAttributeFilterable,
};
