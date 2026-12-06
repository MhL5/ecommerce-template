import { clientEnv } from "@/env/clientEnv";
import { phoneNumberClient } from "better-auth/client/plugins";
import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

const authClient = createAuthClient({
  baseURL: clientEnv.NEXT_PUBLIC_FRONTEND_DOMAIN,
  plugins: [phoneNumberClient(), adminClient()],
});

export { authClient };
