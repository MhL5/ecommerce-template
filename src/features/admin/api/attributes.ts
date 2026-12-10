import {
  AttributeSaveError,
  deleteAttribute,
  listAdminAttributes,
  saveAttribute,
  setAttributeFilterable,
} from "@/features/admin/server/attributes";
import { hasOptions } from "@/features/admin/utils/attribute-values";
import { revalidateCatalog } from "@/features/products/server/revalidate";
import { adminProcedure } from "@/lib/orpc/base";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

const id = z.object({ id: z.uuid() });

const attributeType = z.enum([
  "text",
  "number",
  "boolean",
  "select",
  "multiselect",
]);

const attributeFields = z
  .object({
    /** Leave out to create a new Attribute. */
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(40),
    type: attributeType,
    /** Only kept for `number`. */
    unit: z
      .string()
      .trim()
      .max(12)
      .nullable()
      .transform((unit) => unit || null),
    isFilterable: z.boolean(),
    /** Allowed values of `select` / `multiselect`, in order; `id`s keep rows. */
    options: z
      .array(
        z.object({
          id: z.uuid().optional(),
          value: z.string().trim().min(1).max(60),
        }),
      )
      .max(100),
  })
  .superRefine((input, ctx) => {
    if (!hasOptions(input.type)) return;
    if (input.options.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Add at least one value",
      });
    const values = input.options.map((option) => option.value.toLowerCase());
    if (new Set(values).size !== values.length)
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Values must be different",
      });
  });

/**
 * A Product's Attribute values, in display order: text, a number, yes / no,
 * or option ids (one for `select`). Checked against each Attribute's type.
 */
const attributeValuesInput = z
  .array(
    z.object({
      attributeId: z.uuid(),
      value: z.union([
        z.string().max(500),
        z.number().finite(),
        z.boolean(),
        z.array(z.uuid()).max(100),
      ]),
    }),
  )
  .max(100);

/** Shop-wide Attributes. Every change refreshes the cached catalogue. */
const attributes = {
  /** In display order, with how many Products use each one and its options. */
  list: adminProcedure
    .meta(openapi({ method: "GET", path: "/admin/attributes" }))
    .handler(() => listAdminAttributes()),

  /** Creates an Attribute, or updates it when `id` is given. */
  save: adminProcedure
    .meta(openapi({ method: "POST", path: "/admin/attributes" }))
    .input(attributeFields)
    .handler(async ({ input, errors }) => {
      try {
        const attribute = await saveAttribute(input);
        if (!attribute) throw errors.NOT_FOUND();
        revalidateCatalog();
        return attribute;
      } catch (error) {
        if (error instanceof AttributeSaveError)
          throw errors.CONFLICT({ message: error.message });
        throw error;
      }
    }),

  /** Shows or hides it as a listing filter. */
  setFilterable: adminProcedure
    .meta(
      openapi({ method: "POST", path: "/admin/attributes/{id}/filterable" }),
    )
    .input(id.extend({ isFilterable: z.boolean() }))
    .handler(async ({ input, errors }) => {
      const attribute = await setAttributeFilterable(
        input.id,
        input.isFilterable,
      );
      if (!attribute) throw errors.NOT_FOUND();
      revalidateCatalog();
      return attribute;
    }),

  /** Refused (CONFLICT) while a Product that isn't deleted uses it. */
  delete: adminProcedure
    .meta(openapi({ method: "DELETE", path: "/admin/attributes/{id}" }))
    .input(id)
    .handler(async ({ input, errors }) => {
      const result = await deleteAttribute(input.id);
      if (!result.ok)
        throw result.reason === "not-found"
          ? errors.NOT_FOUND()
          : errors.CONFLICT({ message: result.message });
      revalidateCatalog();
      return { ok: true };
    }),
};

export { attributes, attributeValuesInput };
