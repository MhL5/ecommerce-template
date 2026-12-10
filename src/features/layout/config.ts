import { productsHref } from "@/features/products/utils/query";
import type { Route } from "next";

const SITE_NAME = "Northstar";
const SITE_TAGLINE = "Well-made goods for everyday life";

type NavLink = { label: string; href: Route };

/** Categories the header shows on wide screens; the mobile menu shows all. */
const HEADER_CATEGORY_LIMIT = 3;

/**
 * The shop's main navigation: Shop all, New in, the categories in the order
 * the admin set (the first `limit` when given), then Deals.
 */
function buildMainNav(
  categories: { id: string; name: string }[],
  limit?: number,
): NavLink[] {
  return [
    { label: "Shop all", href: "/products" },
    { label: "New in", href: productsHref({ sort: "newest" }) },
    ...categories.slice(0, limit).map((category) => ({
      label: category.name,
      href: productsHref({ categories: [category.id] }),
    })),
    { label: "Deals", href: productsHref({ onSale: true }) },
  ];
}

export {
  buildMainNav,
  HEADER_CATEGORY_LIMIT,
  SITE_NAME,
  SITE_TAGLINE,
  type NavLink,
};
