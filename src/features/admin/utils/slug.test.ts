import { describe, expect, it } from "vitest";

import { SLUG_MAX_LENGTH, isValidSlug, slugify } from "./slug";

describe("slugify", () => {
  it.each([
    ["Electronics", "electronics"],
    ["Home & Kitchen", "home-kitchen"],
    ["Sports  &  Outdoors", "sports-outdoors"],
    ["Café Noir", "cafe-noir"],
    ["  --Trail_Runner 2--  ", "trail-runner-2"],
    ["A/B Tested!", "ab-tested"],
  ])("turns %j into %j", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it("keeps Persian letters and splits on the zero-width non-joiner", () => {
    expect(slugify("لوازم خانگی")).toBe("لوازم-خانگی");
    expect(slugify("آرایشی‌بهداشتی")).toBe("آرایشی-بهداشتی");
  });

  it("returns an empty string when nothing usable is left", () => {
    expect(slugify("&&& !!!")).toBe("");
  });

  it("caps the length without leaving a trailing dash", () => {
    const slug = slugify(`${"a".repeat(SLUG_MAX_LENGTH - 1)} b`);
    expect(slug).toBe("a".repeat(SLUG_MAX_LENGTH - 1));
  });

  it("always produces a valid slug when it produces one", () => {
    for (const name of ["Electronics", "Home & Kitchen", "لوازم خانگی"])
      expect(isValidSlug(slugify(name))).toBe(true);
  });
});

describe("isValidSlug", () => {
  it.each(["electronics", "home-kitchen", "size-10", "لوازم-خانگی"])(
    "accepts %j",
    (slug) => {
      expect(isValidSlug(slug)).toBe(true);
    },
  );

  it.each([
    "",
    "Home",
    "home kitchen",
    "home--kitchen",
    "-home",
    "home-",
    "home_kitchen",
    "a".repeat(SLUG_MAX_LENGTH + 1),
  ])("rejects %j", (slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });
});
