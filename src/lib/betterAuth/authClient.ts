import { clientEnv } from "@/env/clientEnv";
import { createAuthClient } from "better-auth/react";

const authClient = createAuthClient({
  baseURL: clientEnv.NEXT_PUBLIC_FRONTEND_DOMAIN,
});

export { authClient };
