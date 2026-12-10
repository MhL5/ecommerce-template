"use client";

import { Img } from "@/components/ui/Img";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useProductImageActions } from "@/features/admin/hooks/use-admin";
import type { AdminImage } from "@/features/admin/types";
import { toastError } from "@/features/admin/utils/errors";
import {
  IMAGE_CONTENT_TYPES,
  MAX_PRODUCT_IMAGES,
  imageFileProblem,
  moveItem,
} from "@/features/admin/utils/product-images";
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Delete02Icon,
  ImageUpload01Icon,
  StarIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type Dispatch, type SetStateAction, useRef, useState } from "react";

/**
 * A gallery image in the form. Images of a saved Product carry their row id;
 * images uploaded while creating one carry their bucket `key` (also used as
 * `id`) and are recorded when the Product is created.
 */
type ImageDraft = AdminImage & { key?: string };

type ImagesSectionProps = {
  /** The saved Product, or `null` while creating one. */
  productId: string | null;
  /** Default alt text. */
  productName: string;
  images: ImageDraft[];
  onChange: Dispatch<SetStateAction<ImageDraft[]>>;
  /** True while an upload or change is in flight. */
  onBusyChange?: (busy: boolean) => void;
};

/**
 * The Product's images: upload, reorder, pick the cover (always the first)
 * and set alt text. On a saved Product every change is saved straight away;
 * on a new one they are kept in the form until it is created.
 */
function ImagesSection({
  productId,
  productName,
  images,
  onChange,
  onBusyChange,
}: ImagesSectionProps) {
  const actions = useProductImageActions();
  const [busy, setBusyState] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const room = MAX_PRODUCT_IMAGES - images.length;

  function setBusy(next: boolean) {
    setBusyState(next);
    onBusyChange?.(next);
  }

  /** Runs a change on a saved Product and shows the gallery it returns. */
  async function save(title: string, change: () => Promise<AdminImage[]>) {
    setBusy(true);
    try {
      const gallery = await change();
      onChange(gallery);
    } catch (error) {
      toastError(title, error);
    } finally {
      setBusy(false);
    }
  }

  async function upload(files: File[]) {
    const accepted: File[] = [];
    for (const file of files) {
      const problem = imageFileProblem(file);
      if (problem) toastError(`Couldn’t add ${file.name}`, new Error(problem));
      else accepted.push(file);
    }
    if (accepted.length > room)
      toastError(
        "Too many images",
        new Error(
          `A product can have ${MAX_PRODUCT_IMAGES} images. Only the first ${room} were added.`,
        ),
      );

    setBusy(true);
    setUploading(true);
    try {
      for (const file of accepted.slice(0, Math.max(room, 0))) {
        try {
          const { key, url } = await actions.uploadImage(file, productId);
          if (productId) {
            const gallery = await actions.addImage({ productId, key });
            onChange(gallery);
          } else
            onChange((current) => [...current, { id: key, key, url, alt: "" }]);
        } catch (error) {
          toastError(`Couldn’t upload ${file.name}`, error);
        }
      }
    } finally {
      setUploading(false);
      setBusy(false);
    }
  }

  function reorder(next: ImageDraft[]) {
    if (!productId) return onChange(next);
    void save("Couldn’t reorder the images", () =>
      actions.reorderImages({
        productId,
        imageIds: next.map((image) => image.id),
      }),
    );
  }

  function makeCover(image: ImageDraft, index: number) {
    if (!productId) return onChange(moveItem(images, index, -index));
    void save("Couldn’t change the cover", () => actions.setCover(image.id));
  }

  function remove(image: ImageDraft) {
    if (!productId)
      return onChange((current) =>
        current.filter((entry) => entry.id !== image.id),
      );
    void save("Couldn’t delete the image", () => actions.deleteImage(image.id));
  }

  function commitAlt(image: ImageDraft, value: string) {
    const alt = value.trim();
    if (alt === image.alt) return;
    if (!productId)
      return onChange((current) =>
        current.map((entry) =>
          entry.id === image.id ? { ...entry, alt } : entry,
        ),
      );
    void save("Couldn’t save the alt text", () =>
      actions.setAlt({ id: image.id, alt }),
    );
  }

  return (
    <FieldSet className="gap-4">
      <FieldDescription>
        The first image is the cover: it shows on product cards and opens the
        gallery. JPEG, PNG, WebP or AVIF, up to 5 MB each.{" "}
        {productId
          ? "Image changes are saved straight away."
          : "Images are saved when you create the product."}
      </FieldDescription>

      {images.length > 0 && (
        <ol className="grid gap-3 sm:grid-cols-2">
          {images.map((image, index) => {
            const label = `image ${index + 1}`;
            return (
              <li
                key={image.id}
                className="flex gap-3 rounded-lg border p-2"
                aria-label={index === 0 ? `${label} (cover)` : label}
              >
                <span className="relative size-20 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
                  <Img
                    src={image.url}
                    alt=""
                    fill
                    sizes="80px"
                    // Straight from the bucket, so a fresh upload shows at once.
                    unoptimized
                    className="object-cover"
                  />
                  {index === 0 && (
                    <Badge className="absolute start-1 top-1">Cover</Badge>
                  )}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Input
                    // Remounts with the saved text after a save.
                    key={image.alt}
                    aria-label={`Alt text for ${label}`}
                    placeholder={productName || "Alt text"}
                    defaultValue={image.alt}
                    maxLength={200}
                    disabled={busy}
                    onBlur={(event) => commitAlt(image, event.target.value)}
                    onKeyDown={(event) => {
                      // Enter saves the alt text instead of the form.
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      event.currentTarget.blur();
                    }}
                  />
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${label} earlier`}
                      disabled={busy || index === 0}
                      onClick={() => reorder(moveItem(images, index, -1))}
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} strokeWidth={2} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move ${label} later`}
                      disabled={busy || index === images.length - 1}
                      onClick={() => reorder(moveItem(images, index, 1))}
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Make ${label} the cover`}
                      title="Make cover"
                      disabled={busy || index === 0}
                      onClick={() => makeCover(image, index)}
                    >
                      <HugeiconsIcon icon={StarIcon} strokeWidth={2} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${label}`}
                      disabled={busy}
                      onClick={() => remove(image)}
                    >
                      <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div>
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_CONTENT_TYPES.join(",")}
          multiple
          hidden
          aria-label="Choose images to upload"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (files.length > 0) void upload(files);
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy || room <= 0}
          onClick={() => fileInput.current?.click()}
        >
          <HugeiconsIcon
            icon={ImageUpload01Icon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          {uploading ? "Uploading…" : "Upload images"}
        </Button>
        {room <= 0 && (
          <FieldDescription className="mt-2">
            Up to {MAX_PRODUCT_IMAGES} images per product.
          </FieldDescription>
        )}
      </div>
    </FieldSet>
  );
}

export { ImagesSection, type ImageDraft };
