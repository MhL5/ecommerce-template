/*
 * Rules for Product images that the admin form and the server share: which
 * files may be uploaded, where they go in the bucket, and gallery ordering.
 * The first image in a gallery is its cover.
 */

/** Accepted upload types and the file extension each is stored under. */
const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
} as const;

type ImageContentType = keyof typeof IMAGE_TYPES;

const IMAGE_CONTENT_TYPES = Object.keys(IMAGE_TYPES) as [
  ImageContentType,
  ...ImageContentType[],
];

/** 5 MB. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Per Product. */
const MAX_PRODUCT_IMAGES = 12;

/** Key folder for images uploaded before their Product is created. */
const NEW_PRODUCT_FOLDER = "new";

function isImageContentType(type: string): type is ImageContentType {
  return Object.hasOwn(IMAGE_TYPES, type);
}

/** Why a file can't be uploaded, or `null` when it can. */
function imageFileProblem(file: { type: string; size: number }) {
  if (!isImageContentType(file.type))
    return "Use a JPEG, PNG, WebP or AVIF image";
  if (file.size <= 0) return "The file is empty";
  if (file.size > MAX_IMAGE_BYTES) return "Images can be at most 5 MB";
  return null;
}

/**
 * The bucket key for a new upload: `products/<productId>/<id>.<ext>`, or
 * `products/new/<id>.<ext>` before the Product exists. `id` is a random UUID.
 */
function productImageKey(
  productId: string | null,
  contentType: ImageContentType,
  id: string,
) {
  return `products/${productId ?? NEW_PRODUCT_FOLDER}/${id}.${IMAGE_TYPES[contentType]}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const EXTENSIONS = [...new Set(Object.values(IMAGE_TYPES))].join("|");

/**
 * Whether `key` is one `productImageKey` could have made for this Product
 * (or for a Product not created yet), so a client can't record any object.
 */
function isProductImageKey(key: string, productId: string | null) {
  const folders = productId
    ? `(?:${productId}|${NEW_PRODUCT_FOLDER})`
    : NEW_PRODUCT_FOLDER;
  return new RegExp(`^products/${folders}/${UUID}\\.(?:${EXTENSIONS})$`).test(
    key,
  );
}

/** `ids` with `id` moved to the front (the cover). */
function withCoverFirst<T extends string>(ids: readonly T[], id: T) {
  if (!ids.includes(id)) return [...ids];
  return [id, ...ids.filter((entry) => entry !== id)];
}

/** `items` with the one at `index` moved by `offset` places (clamped). */
function moveItem<T>(items: readonly T[], index: number, offset: number) {
  const target = Math.min(Math.max(index + offset, 0), items.length - 1);
  if (index < 0 || index >= items.length || target === index) return [...items];
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item!);
  return next;
}

/** Same ids, each once, in any order. */
function sameIds(a: readonly string[], b: readonly string[]) {
  const set = new Set(a);
  return (
    set.size === a.length &&
    new Set(b).size === b.length &&
    a.length === b.length &&
    b.every((id) => set.has(id))
  );
}

export {
  IMAGE_CONTENT_TYPES,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_PRODUCT_IMAGES,
  imageFileProblem,
  isImageContentType,
  isProductImageKey,
  moveItem,
  productImageKey,
  sameIds,
  withCoverFirst,
  type ImageContentType,
};
