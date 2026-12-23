/** The order for a product placed after every other product of its category. */
export function nextMenuItemOrder(lastOrder: number | null | undefined) {
  return Math.max(0, lastOrder ?? 0) + 1;
}

export type MenuItemOrderChange =
  | { kind: "unchanged" }
  /** A new product without a number of its own goes to the end. */
  | { kind: "last" }
  | { kind: "set"; order: number }
  | { kind: "invalid" };

/**
 * What saving the form should do with the order. `initial` is the text the
 * form opened with, or null for a new product.
 */
export function readMenuItemOrder(value: string, initial: string | null): MenuItemOrderChange {
  const text = value.trim();
  if (initial !== null && text === initial.trim()) return { kind: "unchanged" };
  if (!text) return { kind: initial === null ? "last" : "invalid" };
  return /^\d{1,6}$/.test(text) ? { kind: "set", order: Number(text) } : { kind: "invalid" };
}
