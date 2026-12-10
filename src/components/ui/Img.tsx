// eslint-disable-next-line no-restricted-imports -- this is the sanctioned wrapper
import NextImage from "next/image";
import type { ComponentProps } from "react";

type ImgProps = ComponentProps<typeof NextImage>;

/** Shown when there is no image, e.g. a Product nobody uploaded photos for. */
const PLACEHOLDER_IMAGE = "/placeholder.svg";

function Img({ alt, src, ...props }: ImgProps) {
  return <NextImage alt={alt} src={src || PLACEHOLDER_IMAGE} {...props} />;
}

export { Img, PLACEHOLDER_IMAGE, type ImgProps };
