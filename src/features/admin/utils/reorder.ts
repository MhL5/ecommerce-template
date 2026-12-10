type MoveDirection = "up" | "down";

/**
 * Moves `id` one place up or down in `ids` (already in display order).
 * Returns the same array when the id is unknown or already at that end.
 */
function moveItem<T>(ids: readonly T[], id: T, direction: MoveDirection) {
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/**
 * The `position` updates that turn `rows` into `order` (positions 0, 1, 2…).
 * Rows already at their index are left out, so a move writes two rows and
 * gaps or duplicates from older data are repaired on the way.
 */
function positionUpdates<T>(
  rows: readonly { id: T; position: number }[],
  order: readonly T[],
) {
  const current = new Map(rows.map((row) => [row.id, row.position]));
  return order.flatMap((id, position) =>
    current.get(id) === position ? [] : [{ id, position }],
  );
}

export { moveItem, positionUpdates, type MoveDirection };
