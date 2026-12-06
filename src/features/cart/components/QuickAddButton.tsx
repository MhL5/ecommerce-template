"use client";

import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { toast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useCart,
  useCartActions,
  useCartQuantity,
} from "@/features/cart/hooks/use-cart";
import { maxQuantityFor } from "@/features/cart/utils/lines";
import type { Product } from "@/features/products/types";
import { hasVariants } from "@/features/products/utils/product";
import { errorMessage } from "@/lib/errorMessage";
import { Settings02Icon, ShoppingBagAddIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";

/**
 * One-tap "add 1 to cart" for product cards. Products with options link to
 * their page instead, where the shopper picks a variant.
 */
function QuickAddButton({ product }: { product: Product }) {
  if (hasVariants(product)) return <ChooseOptionsButton product={product} />;
  return <AddOneButton product={product} />;
}

function ChooseOptionsButton({ product }: { product: Product }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Choose options for ${product.name}`}
            nativeButton={false}
            render={<Link href={`/products/${product.slug}`} />}
          />
        }
      >
        <HugeiconsIcon icon={Settings02Icon} strokeWidth={2} />
      </TooltipTrigger>
      <TooltipContent>Choose options</TooltipContent>
    </Tooltip>
  );
}

function AddOneButton({ product }: { product: Product }) {
  const router = useRouter();
  const { hydrated } = useCart();
  const { addToCart, isPending } = useCartActions();
  const key = { productId: product.id };
  const inCart = useCartQuantity(key);
  const soldOut = product.stock <= 0;
  const full = inCart >= maxQuantityFor(product, undefined);
  const label = soldOut
    ? "Sold out"
    : full
      ? "Maximum already in cart"
      : `Add ${product.name} to cart`;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={label}
            disabled={!hydrated || isPending || soldOut || full}
            onClick={async () => {
              let added: number;
              try {
                added = await addToCart(key, 1);
              } catch (error) {
                toast.add({
                  type: "error",
                  title: "Couldn’t add to cart",
                  description: errorMessage(error),
                });
                return;
              }
              if (added === 0) return;
              toast.add({
                type: "success",
                title: "Added to cart",
                description: product.name,
                actionProps: {
                  children: "View cart",
                  onClick: () => router.push("/cart"),
                },
              });
            }}
          />
        }
      >
        <HugeiconsIcon icon={ShoppingBagAddIcon} strokeWidth={2} />
      </TooltipTrigger>
      <TooltipContent>
        {soldOut ? "Sold out" : full ? "Limit reached" : "Add to cart"}
      </TooltipContent>
    </Tooltip>
  );
}

export { QuickAddButton };
