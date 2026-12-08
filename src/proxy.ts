import { loginHref } from "@/features/auth/utils/redirect";
import { auth } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Server-side guard for /admin. Signed-out visitors go to /login with a
 * return URL; signed-in non-admins go to the home page. `AdminShell` keeps
 * its client-side check for session changes after the page has loaded.
 */
export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const { pathname, search } = request.nextUrl;

  if (!session)
    return NextResponse.redirect(
      new URL(loginHref(pathname + search), request.url),
    );
  if (session.user.role !== "admin")
    return NextResponse.redirect(new URL("/", request.url));

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
