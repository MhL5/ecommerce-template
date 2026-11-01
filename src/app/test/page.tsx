"use client";

import { authClient } from "@/lib/betterAuth/authClient";

export default function Page() {
  const session = authClient.useSession();

  return (
    <section className="grid min-h-dvh w-full place-items-center">
      <div>
        <pre
          dir="auto"
          className="text-base text-wrap wrap-break-word [word-break:break-word] [direction:ltr] [word-wrap:break-word]"
        >
          {JSON.stringify(session, null, 2)}
        </pre>
      </div>
    </section>
  );
}
