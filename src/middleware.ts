import { NextRequest, NextResponse } from "next/server";

const ALLOWED_WAITLIST_PATHS = new Set([
  "/",
  "/privacy",
  "/api/waitlist",
  "/icon.svg",
  "/opengraph-image",
  "/robots.txt",
  "/sitemap.xml",
]);

export function middleware(request: NextRequest) {
  const isWaitlistMode = process.env.WAITLIST_MODE?.trim().toLowerCase() === "true";
  if (!isWaitlistMode) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  if (
    ALLOWED_WAITLIST_PATHS.has(pathname) ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|css|js|txt)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "PrintFlow is currently in pre-launch waitlist mode." },
      { status: 403 }
    );
  }

  return NextResponse.redirect(new URL("/", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
