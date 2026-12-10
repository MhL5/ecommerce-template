import { describe, expect, it } from "vitest";

import {
  MAX_IMAGE_BYTES,
  imageFileProblem,
  isProductImageKey,
  moveItem,
  productImageKey,
  sameIds,
  withCoverFirst,
} from "./product-images";

const productId = "0b7e5a4c-3f0e-4d6a-9a43-1f2c3d4e5f60";
const otherProductId = "9d1c2b3a-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const uuid = "4f3e2d1c-0b9a-4876-9543-210fedcba987";

describe("imageFileProblem", () => {
  it.each(["image/jpeg", "image/png", "image/webp", "image/avif"])(
    "accepts %s",
    (type) => {
      expect(imageFileProblem({ type, size: 1000 })).toBeNull();
    },
  );

  it.each(["image/gif", "image/svg+xml", "application/pdf", ""])(
    "rejects %s",
    (type) => {
      expect(imageFileProblem({ type, size: 1000 })).toMatch(/JPEG, PNG/);
    },
  );

  it("accepts exactly 5 MB and rejects anything larger", () => {
    const type = "image/png";
    expect(imageFileProblem({ type, size: MAX_IMAGE_BYTES })).toBeNull();
    expect(imageFileProblem({ type, size: MAX_IMAGE_BYTES + 1 })).toMatch(
      /5 MB/,
    );
  });

  it("rejects an empty file", () => {
    expect(imageFileProblem({ type: "image/png", size: 0 })).toMatch(/empty/);
  });
});

describe("productImageKey", () => {
  it("puts an image under its product with the type's extension", () => {
    expect(productImageKey(productId, "image/jpeg", uuid)).toBe(
      `products/${productId}/${uuid}.jpg`,
    );
    expect(productImageKey(productId, "image/avif", uuid)).toBe(
      `products/${productId}/${uuid}.avif`,
    );
  });

  it("uses the `new` folder before the product exists", () => {
    expect(productImageKey(null, "image/webp", uuid)).toBe(
      `products/new/${uuid}.webp`,
    );
  });
});

describe("isProductImageKey", () => {
  it("accepts keys made for the product or for a new product", () => {
    expect(
      isProductImageKey(
        productImageKey(productId, "image/png", uuid),
        productId,
      ),
    ).toBe(true);
    expect(
      isProductImageKey(productImageKey(null, "image/png", uuid), productId),
    ).toBe(true);
    expect(
      isProductImageKey(productImageKey(null, "image/png", uuid), null),
    ).toBe(true);
  });

  it("rejects keys of another product, other folders and odd names", () => {
    const foreign = productImageKey(otherProductId, "image/png", uuid);
    expect(isProductImageKey(foreign, productId)).toBe(false);
    expect(isProductImageKey(foreign, null)).toBe(false);
    for (const key of [
      `avatars/${uuid}.png`,
      `products/new/${uuid}.gif`,
      `products/new/${uuid}.png/../../secret`,
      `products/new/not-a-uuid.png`,
      `/products/new/${uuid}.png`,
    ])
      expect(isProductImageKey(key, productId), key).toBe(false);
  });
});

describe("withCoverFirst", () => {
  it("moves the cover to the front and keeps the rest in order", () => {
    expect(withCoverFirst(["a", "b", "c", "d"], "c")).toEqual([
      "c",
      "a",
      "b",
      "d",
    ]);
  });

  it("leaves the order alone for an unknown id", () => {
    expect(withCoverFirst(["a", "b"], "z")).toEqual(["a", "b"]);
  });
});

describe("moveItem", () => {
  it("moves an item earlier or later", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 2, -2)).toEqual(["c", "a", "b"]);
  });

  it("clamps at either end", () => {
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 5)).toEqual(["a", "c", "b"]);
  });
});

describe("sameIds", () => {
  it("is true for the same ids in any order", () => {
    expect(sameIds(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
  });

  it("is false for missing, extra or repeated ids", () => {
    expect(sameIds(["a", "b"], ["a"])).toBe(false);
    expect(sameIds(["a"], ["a", "b"])).toBe(false);
    expect(sameIds(["a", "b"], ["a", "a"])).toBe(false);
  });
});
