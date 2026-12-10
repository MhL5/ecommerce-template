import { placeOrder } from "@/features/checkout/server/place-order";
import { db } from "@/prisma/db";
import {
  addToCart,
  createCategory,
  createProduct,
  createShippingMethod,
  placeOrderInput,
} from "@/test/integration/factories";
import { describe, expect, it } from "vitest";

import {
  deleteCategory,
  deleteShippingMethod,
  listCategories,
  moveCategory,
  saveCategory,
  setShippingMethodActive,
} from "./catalog-settings";

const categoryFields = {
  name: "Garden",
  slug: "garden",
  description: "",
  image: "",
  isActive: true,
};

describe("categories", () => {
  it("adds a new category at the end and refuses a taken slug", async () => {
    await createCategory({ name: "Tools", position: 4 });

    const created = await saveCategory(categoryFields);
    expect(created).toMatchObject({ ok: true, value: { position: 5 } });

    expect(await saveCategory({ ...categoryFields, name: "Garden 2" })).toEqual(
      { ok: false, reason: "taken", by: "Garden" },
    );
  });

  it("moves a category one place and keeps the order compact", async () => {
    const a = await createCategory({ position: 0 });
    const b = await createCategory({ position: 0 });
    const c = await createCategory({ position: 7 });

    expect(await moveCategory(c.id, "up")).toBe(true);

    expect(
      (await listCategories()).map((row) => [row.id, row.position]),
    ).toEqual([
      [a.id, 0],
      [c.id, 1],
      [b.id, 2],
    ]);
  });

  it("only deletes a category no live product uses", async () => {
    const category = await createCategory();
    const { product } = await createProduct({ categoryId: category.id });

    expect(await deleteCategory(category.id)).toEqual({
      ok: false,
      reason: "in-use",
      count: 1,
    });

    await db.product.update({
      where: { id: product.id },
      data: { status: "archived" },
    });
    expect(await deleteCategory(category.id)).toEqual({
      ok: true,
      value: null,
    });
  });
});

describe("Shipping Methods", () => {
  it("deactivates a method Orders use instead of deleting it", async () => {
    const used = await createShippingMethod();
    await createShippingMethod({ code: "express", name: "Express" });
    const { variant } = await createProduct();
    await addToCart({ guest: true }, variant.id);
    await placeOrder(placeOrderInput(), null);

    expect(await deleteShippingMethod(used.id)).toEqual({
      ok: true,
      value: { deleted: false },
    });
    expect(
      await db.shippingMethod.findUniqueOrThrow({ where: { id: used.id } }),
    ).toMatchObject({ isActive: false });
  });

  it("deletes an unused method", async () => {
    await createShippingMethod();
    const unused = await createShippingMethod({ code: "express" });

    expect(await deleteShippingMethod(unused.id)).toEqual({
      ok: true,
      value: { deleted: true },
    });
  });

  it("keeps the last active method", async () => {
    const only = await createShippingMethod();

    expect(await setShippingMethodActive(only.id, false)).toEqual({
      ok: false,
      reason: "last-active",
    });
  });
});
