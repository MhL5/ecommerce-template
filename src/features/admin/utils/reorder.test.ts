import { describe, expect, it } from "vitest";

import { moveItem, positionUpdates } from "./reorder";

describe("moveItem", () => {
  const ids = ["a", "b", "c"];

  it("swaps with the previous item when moving up", () => {
    expect(moveItem(ids, "b", "up")).toEqual(["b", "a", "c"]);
  });

  it("swaps with the next item when moving down", () => {
    expect(moveItem(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("leaves the first item in place when moving up", () => {
    expect(moveItem(ids, "a", "up")).toBe(ids);
  });

  it("leaves the last item in place when moving down", () => {
    expect(moveItem(ids, "c", "down")).toBe(ids);
  });

  it("ignores unknown ids", () => {
    expect(moveItem(ids, "z", "up")).toBe(ids);
  });

  it("does not mutate the input", () => {
    moveItem(ids, "c", "up");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});

describe("positionUpdates", () => {
  it("writes only the rows whose position changes", () => {
    const rows = [
      { id: "a", position: 0 },
      { id: "b", position: 1 },
      { id: "c", position: 2 },
    ];
    expect(positionUpdates(rows, ["a", "c", "b"])).toEqual([
      { id: "c", position: 1 },
      { id: "b", position: 2 },
    ]);
  });

  it("renumbers gaps and duplicates from 0", () => {
    const rows = [
      { id: "a", position: 0 },
      { id: "b", position: 0 },
      { id: "c", position: 7 },
    ];
    expect(positionUpdates(rows, ["a", "b", "c"])).toEqual([
      { id: "b", position: 1 },
      { id: "c", position: 2 },
    ]);
  });

  it("returns nothing when the order is unchanged", () => {
    const rows = [
      { id: "a", position: 0 },
      { id: "b", position: 1 },
    ];
    expect(positionUpdates(rows, ["a", "b"])).toEqual([]);
  });
});
