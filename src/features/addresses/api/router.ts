import type { SavedAddress } from "@/features/addresses/types";
import { addressSchema } from "@/features/addresses/utils/schema";
import { authedProcedure } from "@/lib/orpc/base";
import { db } from "@/prisma/db";
import type { Address } from "@/prisma/generated/client";
import { openapi } from "@orpc/openapi";
import { z } from "zod";

function toSavedAddress(row: Address): SavedAddress {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label ?? "",
    recipientName: row.recipientName,
    recipientMobile: row.recipientMobile,
    province: row.province,
    city: row.city,
    streetAddress: row.streetAddress,
    postalCode: row.postalCode,
    isDefault: row.isDefaultShipping,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Validated (normalised) form values → columns; an empty nickname is stored as null. */
function toColumns(input: z.output<typeof addressSchema>) {
  return {
    label: input.label || null,
    recipientName: input.recipientName,
    recipientMobile: input.recipientMobile,
    province: input.province,
    city: input.city,
    streetAddress: input.streetAddress,
    postalCode: input.postalCode,
  };
}

/** The signed-in user's address book. */
const addressesRouter = {
  /** Default first, then oldest first. */
  list: authedProcedure
    .meta(openapi({ method: "GET", path: "/addresses" }))
    .handler(async ({ context }) => {
      const rows = await db.address.findMany({
        where: { userId: context.user.id },
        orderBy: [{ isDefaultShipping: "desc" }, { createdAt: "asc" }],
      });
      return rows.map(toSavedAddress);
    }),

  /** Adds an address, or updates it when `id` is given. A first address becomes the default. */
  save: authedProcedure
    .meta(openapi({ method: "POST", path: "/addresses" }))
    .input(addressSchema.extend({ id: z.uuid().optional() }))
    .handler(async ({ input, context, errors }) => {
      const userId = context.user.id;
      const { id, ...fields } = input;

      if (id) {
        const updated = await db.address.updateManyAndReturn({
          where: { id, userId },
          data: toColumns(fields),
        });
        if (!updated[0]) throw errors.NOT_FOUND();
        return toSavedAddress(updated[0]);
      }

      const hasAny = (await db.address.count({ where: { userId } })) > 0;
      const row = await db.address.create({
        data: {
          ...toColumns(fields),
          userId,
          isDefaultShipping: !hasAny,
          isDefaultBilling: !hasAny,
        },
      });
      return toSavedAddress(row);
    }),

  /** Removes an address; if it was the default, the oldest remaining one takes over. */
  delete: authedProcedure
    .meta(openapi({ method: "DELETE", path: "/addresses/{id}" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      const userId = context.user.id;
      const removed = await db.address.findFirst({
        where: { id: input.id, userId },
      });
      if (!removed) throw errors.NOT_FOUND();

      await db.$transaction(async (tx) => {
        await tx.address.delete({ where: { id: removed.id } });
        if (!removed.isDefaultShipping) return;
        const heir = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: "asc" },
        });
        if (heir)
          await tx.address.update({
            where: { id: heir.id },
            data: { isDefaultShipping: true, isDefaultBilling: true },
          });
      });
      return { ok: true };
    }),

  setDefault: authedProcedure
    .meta(openapi({ method: "POST", path: "/addresses/{id}/default" }))
    .input(z.object({ id: z.uuid() }))
    .handler(async ({ input, context, errors }) => {
      const userId = context.user.id;
      const target = await db.address.findFirst({
        where: { id: input.id, userId },
      });
      if (!target) throw errors.NOT_FOUND();

      await db.$transaction([
        db.address.updateMany({
          where: { userId, id: { not: target.id } },
          data: { isDefaultShipping: false, isDefaultBilling: false },
        }),
        db.address.update({
          where: { id: target.id },
          data: { isDefaultShipping: true, isDefaultBilling: true },
        }),
      ]);
      return { ok: true };
    }),
};

export { addressesRouter, toSavedAddress };
