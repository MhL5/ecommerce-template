import { clientEnv } from "@/env/clientEnv";
import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";
import { adminClient } from "better-auth/client/plugins";

const authClient = createAuthClient({
  baseURL: clientEnv.NEXT_PUBLIC_FRONTEND_DOMAIN,
  plugins: [phoneNumberClient(), adminClient()],
});

export { authClient };
