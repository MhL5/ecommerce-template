import { createEnv } from "@t3-oss/env-nextjs";

/**
 * NOTE:using @ import for `urlSchema` breaks env validation
 * causes this error:Cannot find module './src/schema/urlSchema'
 */
import { urlSchema } from "../schema/urlSchema";

const clientEnv = createEnv({
  client: {
    NEXT_PUBLIC_FRONTEND_DOMAIN: urlSchema,
    NEXT_PUBLIC_CONTACT_US_SUPPORT_LINK: urlSchema,
    /**
     * Public URL that serves the image bucket's objects, without a trailing
     * slash, e.g. `https://<endpoint>/<bucket>` or a CDN in front of it. An
     * uploaded image's URL is this plus `/<key>`.
     */
    NEXT_PUBLIC_IMAGES_BASE_URL: urlSchema.optional(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_FRONTEND_DOMAIN: process.env["NEXT_PUBLIC_FRONTEND_DOMAIN"],
    NEXT_PUBLIC_CONTACT_US_SUPPORT_LINK:
      process.env["NEXT_PUBLIC_CONTACT_US_SUPPORT_LINK"],
    NEXT_PUBLIC_IMAGES_BASE_URL: process.env["NEXT_PUBLIC_IMAGES_BASE_URL"],
  },
});

export { clientEnv };
