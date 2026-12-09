import { describe, expect, it } from "vitest";

import {
  combinationKey,
  combinationProblem,
  combinations,
  matchRows,
  planVariants,
  variantTitle,
} from "./variants";

describe("combinations", () => {
  it("has one empty combination without options (the Default Variant)", () => {
    expect(combinations([])).toEqual([[]]);
  });

  it("takes one value per option, in option then value order", () => {
    expect(
      combinations([
        ["red", "blue"],
        ["s", "m", "l"],
      ]),
    ).toEqual([
      ["red", "s"],
      ["red", "m"],
      ["red", "l"],
      ["blue", "s"],
      ["blue", "m"],
      ["blue", "l"],
    ]);
  });

  it("has none when an option has no values", () => {
    expect(combinations([["red"], []])).toEqual([]);
  });
});

describe("combinationKey", () => {
  it("ignores option order", () => {
    expect(combinationKey(["s", "red"])).toBe(combinationKey(["red", "s"]));
  });
});

describe("variantTitle", () => {
  it("joins the values", () => {
    expect(variantTitle(["Red", "XL"])).toBe("Red / XL");
    expect(variantTitle([])).toBe("");
  });
});

describe("matchRows", () => {
  const rows = [
    { id: "r", name: "Red" },
    { id: "b", name: "Blue" },
  ];

  it("keeps a row by id when it is renamed", () => {
    expect(matchRows(rows, [{ id: "r", name: "Crimson" }])).toEqual(["r"]);
  });

  it("reuses a row by name when a value is added back", () => {
    expect(matchRows(rows, [{ name: "Blue" }, { name: "Green" }])).toEqual([
      "b",
      null,
    ]);
  });

  it("does not give a renamed row to a new input with its old name", () => {
    expect(
      matchRows(rows, [{ id: "r", name: "Crimson" }, { name: "Red" }]),
    ).toEqual(["r", null]);
  });

  it("handles two rows swapping names", () => {
    expect(
      matchRows(rows, [
        { id: "r", name: "Blue" },
        { id: "b", name: "Red" },
      ]),
    ).toEqual(["r", "b"]);
  });

  it("treats unknown ids as new", () => {
    expect(matchRows(rows, [{ id: "x", name: "Pink" }])).toEqual([null]);
  });
});

describe("planVariants", () => {
  const colorBySize = [
    { id: "v-red-s", valueKeys: ["red", "s"], isActive: true },
    { id: "v-red-m", valueKeys: ["red", "m"], isActive: true },
    { id: "v-blue-s", valueKeys: ["blue", "s"], isActive: true },
    { id: "v-blue-m", valueKeys: ["blue", "m"], isActive: false },
  ];

  it("keeps the Default Variant of a product without options", () => {
    const plan = planVariants(
      [],
      [{ id: "default", valueKeys: [], isActive: true }],
    );
    expect(plan).toEqual({
      combinations: [{ valueKeys: [], variantId: "default" }],
      deactivate: [],
    });
  });

  it("creates a Default Variant when there is none", () => {
    expect(planVariants([], []).combinations).toEqual([
      { valueKeys: [], variantId: null },
    ]);
  });

  it("generates every combination for a new product", () => {
    const plan = planVariants([["red", "blue"], ["s"]], []);
    expect(plan.combinations).toEqual([
      { valueKeys: ["red", "s"], variantId: null },
      { valueKeys: ["blue", "s"], variantId: null },
    ]);
    expect(plan.deactivate).toEqual([]);
  });

  it("keeps every row, active or not, when nothing changes", () => {
    const plan = planVariants(
      [
        ["red", "blue"],
        ["s", "m"],
      ],
      colorBySize,
    );
    expect(plan.combinations.map((combo) => combo.variantId)).toEqual([
      "v-red-s",
      "v-red-m",
      "v-blue-s",
      "v-blue-m",
    ]);
    expect(plan.deactivate).toEqual([]);
  });

  it("matches whatever order the options come in", () => {
    const plan = planVariants(
      [
        ["s", "m"],
        ["red", "blue"],
      ],
      colorBySize,
    );
    expect(plan.combinations[0]).toEqual({
      valueKeys: ["s", "red"],
      variantId: "v-red-s",
    });
  });

  it("adds rows for a new value and keeps the rest", () => {
    const plan = planVariants(
      [
        ["red", "blue"],
        ["s", "m", "l"],
      ],
      colorBySize,
    );
    expect(plan.combinations.map((combo) => combo.variantId)).toEqual([
      "v-red-s",
      "v-red-m",
      null,
      "v-blue-s",
      "v-blue-m",
      null,
    ]);
    expect(plan.deactivate).toEqual([]);
  });

  it("deactivates the rows of a removed value", () => {
    const plan = planVariants([["red", "blue"], ["s"]], colorBySize);
    expect(plan.combinations.map((combo) => combo.variantId)).toEqual([
      "v-red-s",
      "v-blue-s",
    ]);
    // v-blue-m was already inactive.
    expect(plan.deactivate).toEqual(["v-red-m"]);
  });

  it("retires every row when an option is added", () => {
    const plan = planVariants(
      [["red", "blue"], ["s", "m"], ["cotton"]],
      [...colorBySize],
    );
    expect(plan.combinations.every((combo) => combo.variantId === null)).toBe(
      true,
    );
    expect(plan.deactivate).toEqual(["v-red-s", "v-red-m", "v-blue-s"]);
  });

  it("retires the Default Variant when the first option is added", () => {
    const plan = planVariants(
      [["red"]],
      [{ id: "default", valueKeys: [], isActive: true }],
    );
    expect(plan.combinations).toEqual([
      { valueKeys: ["red"], variantId: null },
    ]);
    expect(plan.deactivate).toEqual(["default"]);
  });

  it("brings the old Default Variant back when every option is removed", () => {
    const plan = planVariants(
      [],
      [{ id: "default", valueKeys: [], isActive: false }, ...colorBySize],
    );
    expect(plan.combinations).toEqual([
      { valueKeys: [], variantId: "default" },
    ]);
    expect(plan.deactivate).toEqual(["v-red-s", "v-red-m", "v-blue-s"]);
  });

  it("reuses the rows of a combination that comes back", () => {
    const withColorOnly = [
      ...colorBySize.map((variant) => ({ ...variant, isActive: false })),
      { id: "v-red", valueKeys: ["red"], isActive: true },
    ];
    const plan = planVariants(
      [
        ["red", "blue"],
        ["s", "m"],
      ],
      withColorOnly,
    );
    expect(plan.combinations.map((combo) => combo.variantId)).toEqual([
      "v-red-s",
      "v-red-m",
      "v-blue-s",
      "v-blue-m",
    ]);
    expect(plan.deactivate).toEqual(["v-red"]);
  });

  it("prefers an active row over an inactive duplicate", () => {
    const plan = planVariants(
      [["red"]],
      [
        { id: "old", valueKeys: ["red"], isActive: false },
        { id: "live", valueKeys: ["red"], isActive: true },
      ],
    );
    expect(plan.combinations[0]!.variantId).toBe("live");
    expect(plan.deactivate).toEqual([]);
  });
});

describe("combinationProblem", () => {
  const options = [
    ["Red", "Blue"],
    ["S", "M"],
  ];
  const all = [
    ["Red", "S"],
    ["Red", "M"],
    ["Blue", "S"],
    ["Blue", "M"],
  ];

  it("accepts every combination exactly once", () => {
    expect(combinationProblem(options, all)).toBeNull();
    expect(combinationProblem([], [[]])).toBeNull();
  });

  it("rejects a missing combination", () => {
    expect(combinationProblem(options, all.slice(1))).toMatch(/Every/);
  });

  it("rejects a duplicate", () => {
    expect(combinationProblem(options, [...all, ["Red", "S"]])).toMatch(
      /twice/,
    );
  });

  it("rejects values that aren't options", () => {
    expect(combinationProblem(options, [...all, ["Red", "XL"]])).toMatch(
      /not a combination/,
    );
  });
});
