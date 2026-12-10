import { ListingHeader } from "@/features/products/components/listing/ListingHeader";
import { ProductListingView } from "@/features/products/components/listing/ProductListingView";
import { ProductQueryProvider } from "@/features/products/hooks/use-product-query";
import {
  getCategoryById,
  getProductListing,
  withKnownAttributes,
} from "@/features/products/server/queries";
import {
  type RawSearchParams,
  parseProductQuery,
} from "@/features/products/utils/query";

type ProductListingProps = {
  searchParams: Promise<RawSearchParams>;
};

/**
 * Reads the URL (a runtime API), so the page renders it inside Suspense.
 * Filtering, facets and paging run on the server over the cached catalogue.
 */
async function ProductListing({ searchParams }: ProductListingProps) {
  const query = await withKnownAttributes(
    parseProductQuery(await searchParams),
  );
  const [onlyCategory] = query.categories;
  const [{ result, options }, category] = await Promise.all([
    getProductListing(query),
    query.categories.length === 1 && onlyCategory
      ? getCategoryById(onlyCategory)
      : undefined,
  ]);

  return (
    <>
      <ListingHeader query={query} category={category} />
      <ProductQueryProvider query={query}>
        <ProductListingView result={result} options={options} />
      </ProductQueryProvider>
    </>
  );
}

export { ProductListing };
