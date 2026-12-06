"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { QuantitySelector } from "@/features/cart/components/QuantitySelector";
import {
  useCart,
  useCartActions,
  useCartQuantity,
} from "@/features/cart/hooks/use-cart";
import { maxQuantityFor } from "@/features/cart/utils/lines";
import type { Product, ProductVariant } from "@/features/products/types";
import {
  LOW_STOCK_THRESHOLD,
  getLineStock,
  hasVariants,
} from "@/features/products/utils/product";
import { errorMessage } from "@/lib/errorMessage";
import { ShoppingBagAddIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

type AddToCartFormProps = {
  product: Product;
  /** The chosen variant, for products with options. */
  variant?: ProductVariant;
};

function AddToCartForm({ product, variant }: AddToCartFormProps) {
  const router = useRouter();
  const { hydrated } = useCart();
  const { addToCart, isPending } = useCartActions();
  const key = variant
    ? { productId: product.id, variantId: variant.id }
    : { productId: product.id };
  const inCart = useCartQuantity(key);
  const [quantity, setQuantity] = useState(1);
  const quantityId = useId();

  const needsVariant = hasVariants(product) && !variant;
  const stock = getLineStock(product, variant?.id);
  const maxForLine = maxQuantityFor(product, variant?.id);
  const remaining = Math.max(0, maxForLine - inCart);
  const soldOut = stock <= 0;
  const disabled =
    !hydrated || isPending || needsVariant || soldOut || remaining === 0;
  const selected = Math.min(quantity, Math.max(1, remaining));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    let added: number;
    try {
      added = await addToCart(key, selected);
    } catch (error) {
      toast.add({
        type: "error",
        title: "Couldn’t add to cart",
        description: errorMessage(error),
      });
      return;
    }
    if (added === 0) return;

    setQuantity(1);
    toast.add({
      type: "success",
      title: "Added to cart",
      description: `${added} × ${product.name}${variant ? ` (${variant.title})` : ""}`,
      actionProps: {
        children: "View cart",
        onClick: () => router.push("/cart"),
      },
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-auto">
          <FieldLabel htmlFor={quantityId}>Quantity</FieldLabel>
          <QuantitySelector
            id={quantityId}
            value={selected}
            onChange={setQuantity}
            max={Math.max(1, remaining)}
            disabled={disabled}
          />
        </Field>
        <Button
          type="submit"
          size="lg"
          className="flex-1 px-4"
          disabled={disabled}
        >
          <HugeiconsIcon
            icon={ShoppingBagAddIcon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          {needsVariant
            ? "Choose options"
            : soldOut
              ? "Sold out"
              : remaining === 0
                ? "Limit reached"
                : "Add to cart"}
        </Button>
      </div>
      {hydrated &&
        variant &&
        !soldOut &&
        stock <= LOW_STOCK_THRESHOLD &&
        inCart === 0 && (
          <FieldDescription>
            Only {stock} left in {variant.title}
          </FieldDescription>
        )}
      {hydrated && inCart > 0 && (
        <FieldDescription>
          {inCart} already in your cart
          {remaining === 0 && ` — that’s the most we can sell per order.`}
        </FieldDescription>
      )}
    </form>
  );
}

export { AddToCartForm };
