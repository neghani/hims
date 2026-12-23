import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  canAccessPath,
  hasAnyAppRole,
  homePathForRoles,
  normalizeAppRoles,
  rolesRequiredForPath,
} from "@/modules/security/rbac";

function unauthorizedUrl(req: NextRequest, reason: string) {
  return new URL(`/unauthorized?reason=${reason}`, req.url);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
  });
  const isLoggedIn = !!token;
  const roles = normalizeAppRoles(token?.roles);

  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/api/auth");

  if (pathname.startsWith("/login")) {
    if (isLoggedIn && hasAnyAppRole(roles)) {
      // Role-based landing: every role goes to its own home — never bounce
      // an already signed-in user through Keycloak SSO again.
      const home = homePathForRoles(roles);
      return NextResponse.redirect(
        new URL(home ?? "/unauthorized?reason=no-module", req.url),
      );
    }
    if (isLoggedIn) {
      return NextResponse.redirect(
        new URL("/unauthorized?reason=no-roles", req.url),
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/unauthorized")) {
    return NextResponse.next();
  }

  if (isLoggedIn && !hasAnyAppRole(roles) && !isPublic) {
    return NextResponse.redirect(unauthorizedUrl(req, "no-roles"));
  }

  if (pathname === "/" && isLoggedIn) {
    const home = homePathForRoles(roles);
    if (home) {
      return NextResponse.redirect(new URL(home, req.url));
    }
    if (hasAnyAppRole(roles)) {
      return NextResponse.redirect(unauthorizedUrl(req, "no-module"));
    }
  }

  // Generic role gate: every entry in ROUTE_ACCESS is enforced here.
  // API routes get JSON 401/403; pages redirect to /unauthorized.
  const required = rolesRequiredForPath(pathname);
  if (required) {
    const isApiRoute = pathname.startsWith("/api/");
    if (!isLoggedIn) {
      return isApiRoute
        ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        : NextResponse.redirect(new URL("/login", req.url));
    }
    if (!canAccessPath(roles, pathname)) {
      return isApiRoute
        ? NextResponse.json({ error: "Forbidden" }, { status: 403 })
        : NextResponse.redirect(unauthorizedUrl(req, "forbidden"));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/health|_next/static|_next/image|favicon.ico).*)"],
};
