import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * During staged migration:
 * - New autonomous endpoints and screens do not make any Supabase call.
 * - All existing routes retain their old Supabase middleware unchanged.
 *
 * This is routing only: /api/nerve/* APIs verify Better Auth server-side;
 * autonomous-dashboard and autonomous-register verify /api/nerve/me before
 * providing data. Production cutover will remove this temporary split.
 */
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (
    pathname.startsWith("/api/nerve/") ||
    pathname === "/autonomous-login" ||
    pathname === "/autonomous-register" ||
    pathname === "/autonomous-invite" ||
    pathname === "/autonomous-account" ||
    (pathname === "/autonomous-dashboard" || pathname.startsWith("/autonomous-dashboard/")) ||
    pathname === "/autonomous-clinic" ||
    pathname.startsWith("/autonomous-doctor/") ||
    (process.env.NERVE_BACKEND_MODE === "autonomous" && (
      pathname.startsWith("/dr/") ||
      pathname === "/api/public/doctor" ||
      pathname === "/api/public/appointments"
    ))
  ) {
    return NextResponse.next();
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
