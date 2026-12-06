"use client";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useSession } from "@/features/auth/hooks/use-session";
import { loginHref } from "@/features/auth/utils/redirect";
import type { Product } from "@/features/products/types";
import {
  useIsWishlisted,
  useToggleWishlist,
} from "@/features/wishlist/hooks/use-wishlist";
import { errorMessage } from "@/lib/errorMessage";
import { cn } from "@/lib/utils";
import { FavouriteIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname, useRouter } from "next/navigation";

type WishlistButtonProps = {
  product: Pick<Product, "id" | "name">;
  /** `overlay`: round icon on a product image; `default`: labelled button. */
  variant?: "overlay" | "default";
  className?: string;
};

function WishlistButton({
  product,
  variant = "default",
  className,
}: WishlistButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, hydrated: sessionLoaded } = useSession();
  const { toggleWishlist, isPending } = useToggleWishlist();
  const saved = useIsWishlisted(product.id);
  const hydrated = sessionLoaded && !isPending;

  /** The wishlist belongs to an account; visitors are asked to sign in first. */
  async function onClick() {
    if (!user) {
      toast.add({
        title: "Sign in to save products",
        description: "Your wishlist is kept with your account.",
      });
      router.push(loginHref(pathname));
      return;
    }
    let nowSaved: boolean;
    try {
      nowSaved = await toggleWishlist(product.id);
    } catch (error) {
      toast.add({
        type: "error",
        title: "Couldn’t update your wishlist",
        description: errorMessage(error),
      });
      return;
    }
    toast.add({
      title: nowSaved ? "Saved to wishlist" : "Removed from wishlist",
      description: product.name,
      actionProps: nowSaved
        ? { children: "View", onClick: () => router.push("/wishlist") }
        : undefined,
    });
  }

  const icon = (
    <HugeiconsIcon
      icon={FavouriteIcon}
      strokeWidth={2}
      // The svg's own fill="none" beats an inherited fill, so set it here.
      className={cn(saved && "fill-current")}
      data-icon={variant === "default" ? "inline-start" : undefined}
    />
  );

  if (variant === "overlay") {
    return (
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={
          saved
            ? `Remove ${product.name} from wishlist`
            : `Save ${product.name} to wishlist`
        }
        aria-pressed={saved}
        disabled={!hydrated}
        onClick={onClick}
        className={cn(
          "rounded-full bg-background/85 backdrop-blur-sm",
          saved && "text-primary",
          className,
        )}
      >
        {icon}
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      size="lg"
      aria-pressed={saved}
      disabled={!hydrated}
      onClick={onClick}
      className={cn("px-4", saved && "text-primary", className)}
    >
      {icon}
      {saved ? "Saved" : "Save to wishlist"}
    </Button>
  );
}

export { WishlistButton };
