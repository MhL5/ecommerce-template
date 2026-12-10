import { Img } from "@/components/ui/Img";
import { Link } from "@/components/ui/link";
import { SectionHeading } from "@/features/home/components/SectionHeading";
import { PageContainer } from "@/features/layout/components/PageContainer";
import { getCategories } from "@/features/products/server/queries";
import { productsHref } from "@/features/products/utils/query";
import { pluralize } from "@/lib/format";

async function CategoryGrid() {
  const categories = await getCategories();

  return (
    <PageContainer className="flex flex-col gap-6 py-12 sm:py-16">
      <SectionHeading
        title="Shop by category"
        description="Every department, hand-picked for quality."
        href="/products"
        linkLabel="All products"
      />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              href={productsHref({ categories: [category.id] })}
              className="group flex flex-col gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="relative block aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
                {/* A category can be saved without an image. */}
                {category.image && (
                  <Img
                    src={category.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 16vw, (min-width: 768px) 33vw, 50vw"
                    className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                  />
                )}
              </span>
              <span className="flex flex-col gap-0.5 px-0.5">
                <span className="text-sm font-medium">{category.name}</span>
                <span className="text-xs text-muted-foreground">
                  {pluralize(category.productCount, "product")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageContainer>
  );
}

export { CategoryGrid };
