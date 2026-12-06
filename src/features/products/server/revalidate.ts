import { revalidateTag } from "next/cache";

import { CATALOG_TAG } from "./queries";

/**
 * Drops the cached catalogue so the next request reads fresh rows. Called
 * after anything that changes what shoppers see: product edits, stock
 * (checkout, cancellations) and review moderation.
 */
function revalidateCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
}

export { revalidateCatalog };
