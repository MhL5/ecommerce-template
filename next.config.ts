import { clientEnv } from "@/env/clientEnv";
import "@/env/serverEnv";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  logging: { browserToTerminal: true },
  images: {
    remotePatterns: [
      // Seeded product and category photography is hotlinked from Pexels.
      {
        protocol: "https",
        hostname: "images.pexels.com",
        pathname: "/photos/**",
      },
      // Product images uploaded in the admin (see src/lib/s3-client.ts).
      ...(clientEnv.NEXT_PUBLIC_IMAGES_BASE_URL
        ? [new URL(`${clientEnv.NEXT_PUBLIC_IMAGES_BASE_URL}/**`)]
        : []),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    typedEnv: true,
    authInterrupts: true,
    turbopackRustReactCompiler: true,
    agentUpgrade: "security",
  },
};

export default nextConfig;
