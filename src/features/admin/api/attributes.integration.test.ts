import type { AttributeInput } from "@/features/admin/utils/attribute-form";
import { getProducts } from "@/features/products/server/queries";
import { db } from "@/prisma/db";
import { createProduct } from "@/test/integration/factories";
import { ORPCError, call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminRouter } from "./router";

// Every call is made by a signed-in Admin.
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () => ({ user: { id: "admin", role: "admin" } }),
    },
  },
}));

const context = { headers: new Headers(), source: "internal" as const };
const { attributes, products } = adminRouter;

type SaveInput = AttributeInput & { id?: string };

function saveAttribute(input: Partial<SaveInput> & { name: string }) {
  const fields: SaveInput = {
    type: "text",
    unit: null,
    isFilterable: true,
    options: [],
    ...input,
  };
  return call(attributes.save, fields, { context });
}

function setValues(
  productId: string,
  values: {
    attributeId: string;
    value: string | number | boolean | string[];
  }[],
) {
  return call(
    products.update,
    { id: productId, attributes: values },
    { context },
  );
}

/** Resolves to the ORPCError code a promise rejects with. */
async function errorCode(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ORPCError) return `${error.code}: ${error.message}`;
    throw error;
  }
  return "resolved";
}

let productId: string;

beforeEach(async () => {
  ({
    product: { id: productId },
  } = await createProduct());
});

describe("admin.attributes.save", () => {
  it("creates a select attribute with its options and a slug", async () => {
    const material = await saveAttribute({
      name: "Fabric Material",
      type: "select",
      options: [{ value: "Wool" }, { value: "Silk" }],
    });
    expect(material).toMatchObject({
      slug: "fabric-material",
      name: "Fabric Material",
      type: "select",
      isFilterable: true,
      productCount: 0,
      options: [
        { value: "Wool", productCount: 0 },
        { value: "Silk", productCount: 0 },
      ],
    });

    const listed = await call(attributes.list, undefined, { context });
    expect(listed.map((entry) => entry.name)).toEqual(["Fabric Material"]);
  });

  it("refuses a name that exists, ignoring case", async () => {
    await saveAttribute({ name: "Material" });
    expect(await errorCode(saveAttribute({ name: "material" }))).toBe(
      "CONFLICT: material already exists",
    );
  });

  it("renames options in place and keeps the slug", async () => {
    const created = await saveAttribute({
      name: "Material",
      type: "select",
      options: [{ value: "Wool" }, { value: "Silk" }],
    });
    const [wool, silk] = created.options;
    const updated = await saveAttribute({
      id: created.id,
      name: "Fabric",
      type: "select",
      // Swapped names, plus a new value.
      options: [
        { id: wool!.id, value: "Silk" },
        { id: silk!.id, value: "Wool" },
        { value: "Linen" },
      ],
    });
    expect(updated.slug).toBe("material");
    expect(updated.options).toEqual([
      { id: wool!.id, value: "Silk", productCount: 0 },
      { id: silk!.id, value: "Wool", productCount: 0 },
      expect.objectContaining({ value: "Linen" }),
    ]);
  });
});

describe("product Attribute values", () => {
  it("sets typed values on a product and shows them in the shop", async () => {
    const material = await saveAttribute({
      name: "Material",
      type: "select",
      options: [{ value: "Wool" }, { value: "Silk" }],
    });
    const weight = await saveAttribute({
      name: "Weight",
      type: "number",
      unit: "g",
    });
    const features = await saveAttribute({
      name: "Features",
      type: "multiselect",
      isFilterable: false,
      options: [{ value: "GPS" }, { value: "NFC" }],
    });

    const saved = await setValues(productId, [
      { attributeId: weight.id, value: 254.5 },
      { attributeId: material.id, value: [material.options[1]!.id] },
      {
        attributeId: features.id,
        value: features.options.map((option) => option.id),
      },
    ]);
    expect(saved.attributeValues).toEqual([
      { attributeId: weight.id, value: 254.5 },
      { attributeId: material.id, value: [material.options[1]!.id] },
      {
        attributeId: features.id,
        value: features.options.map((option) => option.id),
      },
    ]);

    const [shopProduct] = await getProducts();
    expect(shopProduct!.specs).toEqual([
      { label: "Weight", value: "254.5 g" },
      { label: "Material", value: "Silk" },
      { label: "Features", value: "GPS, NFC" },
    ]);
    // Only filterable Attributes become listing facets.
    expect(shopProduct!.facetValues).toEqual({
      weight: 254.5,
      material: ["Silk"],
    });

    // Leaving `attributes` out keeps them; an empty list clears them.
    await call(products.update, { id: productId, featured: true }, { context });
    expect(await db.productAttributeValue.count()).toBe(4);
    await setValues(productId, []);
    expect(await db.productAttributeValue.count()).toBe(0);
  });

  it("refuses values that don't fit the attribute", async () => {
    const weight = await saveAttribute({ name: "Weight", type: "number" });
    const material = await saveAttribute({
      name: "Material",
      type: "select",
      options: [{ value: "Wool" }, { value: "Silk" }],
    });
    expect(
      await errorCode(
        setValues(productId, [{ attributeId: weight.id, value: "heavy" }]),
      ),
    ).toBe("BAD_REQUEST: Weight needs a number");
    expect(
      await errorCode(
        setValues(productId, [
          {
            attributeId: material.id,
            value: material.options.map((option) => option.id),
          },
        ]),
      ),
    ).toBe("BAD_REQUEST: Material takes one value");
    expect(await db.productAttributeValue.count()).toBe(0);
  });
});

describe("Attributes that products use", () => {
  it("can't be deleted until no live product uses them", async () => {
    const care = await saveAttribute({ name: "Care" });
    await setValues(productId, [{ attributeId: care.id, value: "Hand wash" }]);

    expect(
      await errorCode(call(attributes.delete, { id: care.id }, { context })),
    ).toBe("CONFLICT: Care is set on 1 product. Remove it from them first.");
    expect(await db.attribute.count()).toBe(1);

    // A deleted (archived) product doesn't hold it back.
    await call(products.delete, { id: productId }, { context });
    await expect(
      call(attributes.delete, { id: care.id }, { context }),
    ).resolves.toEqual({ ok: true });
    expect(await db.productAttributeValue.count()).toBe(0);
  });

  it("keep their type and used options, but may widen select to multiselect", async () => {
    const material = await saveAttribute({
      name: "Material",
      type: "select",
      options: [{ value: "Wool" }, { value: "Silk" }],
    });
    const [wool, silk] = material.options;
    await setValues(productId, [
      { attributeId: material.id, value: [wool!.id] },
    ]);

    expect(
      await errorCode(
        saveAttribute({ id: material.id, name: "Material", type: "text" }),
      ),
    ).toMatch(/^CONFLICT: Material is set on 1 product/);
    expect(
      await errorCode(
        saveAttribute({
          id: material.id,
          name: "Material",
          type: "select",
          options: [{ id: silk!.id, value: "Silk" }],
        }),
      ),
    ).toMatch(/^CONFLICT: Wool is set on products/);

    const widened = await saveAttribute({
      id: material.id,
      name: "Material",
      type: "multiselect",
      // Silk is unused, so it may go.
      options: [{ id: wool!.id, value: "Wool" }],
    });
    expect(widened).toMatchObject({
      type: "multiselect",
      productCount: 1,
      options: [{ value: "Wool", productCount: 1 }],
    });
  });
});
