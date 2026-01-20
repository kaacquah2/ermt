/**
 * Proxy for Next.js 16
 *
 * Next.js 16 deprecates the `middleware.ts` file convention in favor of `proxy.ts`.
 * Keep this file minimal (redirects / basic route-level checks) and move complex
 * auth logic to route handlers and server components.
 */

import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"
import { canAccessRoute, parseUserRole, roleDefaultRedirect } from "@/lib/rbac"

export const proxy = auth((req) => {
  const isLoggedIn = !!req.auth
  const pathname = req.nextUrl.pathname
  const isOnLogin = pathname.startsWith("/login")
  const isApiAuth = pathname.startsWith("/api/auth")
  const isPublicAsset = /\.(?:svg|png|jpg|jpeg|gif|webp|ico)$/.test(pathname)
  const isStaticAsset = pathname.startsWith("/_next/static") || pathname.startsWith("/_next/image")

  // Allow API auth routes, public assets, and static assets
  if (isApiAuth || isPublicAsset || isStaticAsset) {
    return NextResponse.next()
  }

  const role = isLoggedIn && req.auth?.user?.role ? parseUserRole(req.auth.user.role) : null

  /**
   * Legacy non-canonical portals.
   *
   * These routes were created outside the governed route groups (`admin|hr|operations|finance|compliance|logistics|producer|buyer|auditor`)
   * and therefore were not strictly enforced by `canAccessRoute()`.
   *
   * We keep the URLs for backwards compatibility, but redirect into canonical role-owned spaces.
   */
  if (isLoggedIn && role) {
    // Regulator views are a compliance-manager capability (read-only oversight).
    if (pathname === "/regulator/export-cases" || pathname.startsWith("/regulator/export-cases/")) {
      return NextResponse.redirect(new URL("/compliance/manager/regulator/export-cases", req.url))
    }
    if (pathname === "/regulator/export-data" || pathname.startsWith("/regulator/export-data/")) {
      return NextResponse.redirect(new URL("/compliance/manager/regulator/export-data", req.url))
    }

    // Bank dashboard is a finance capability (officer/manager).
    if (pathname === "/bank/dashboard" || pathname.startsWith("/bank/dashboard/")) {
      const target =
        role === "Super Admin"
          ? "/finance/manager/bank/dashboard"
          : role === "Finance Manager"
          ? "/finance/manager/bank/dashboard"
          : role === "Finance Officer"
            ? "/finance/officer/bank/dashboard"
            : roleDefaultRedirect(role)
      return NextResponse.redirect(new URL(target, req.url))
    }

    // Shipping-company flow is re-homed under logistics officer space.
    if (pathname === "/shipping-company/dashboard" || pathname.startsWith("/shipping-company/dashboard/")) {
      return NextResponse.redirect(new URL("/logistics/officer/shipping/dashboard", req.url))
    }

    // Sales dashboard is re-homed under operations manager space.
    if (pathname === "/sales/dashboard" || pathname.startsWith("/sales/dashboard/")) {
      return NextResponse.redirect(new URL("/operations/manager/sales/dashboard", req.url))
    }
  }

  // Redirect to login if trying to access protected routes (basic check only)
  // Detailed auth checks are done in route handlers and server components
  if (!isLoggedIn && !isOnLogin && !isPublicAsset && !isStaticAsset) {
    // Only protect non-API routes in proxy
    // API routes handle their own auth via auth-proxy
    if (!pathname.startsWith("/api")) {
      return NextResponse.redirect(new URL("/login", req.url))
    }
  }

  // Redirect to dashboard if already logged in and trying to access login
  // But check for password reset requirement first
  if (isOnLogin && isLoggedIn) {
    // Route users into their canonical role home.
    // If the token contains an unknown role, force logout via 403 page.
    if (!role) return NextResponse.redirect(new URL("/403?logout=1", req.url))
    return NextResponse.redirect(new URL(roleDefaultRedirect(role), req.url))
  }

  // Check if user needs to set/reset password
  if (isLoggedIn && req.auth?.user) {
    const passwordState = (req.auth.user as any).passwordState
    const needsPasswordChange =
      passwordState === "FIRST_LOGIN" || passwordState === "RESET_REQUIRED" || passwordState === "EXPIRED"

    // Redirect to set-password page if needed (except if already there or on API routes)
    if (
      needsPasswordChange &&
      !pathname.startsWith("/auth/set-password") &&
      !pathname.startsWith("/api") &&
      !pathname.startsWith("/auth/reset-password")
    ) {
      return NextResponse.redirect(new URL("/auth/set-password", req.url))
    }

    // Redirect away from set-password if password is already set
    if (passwordState === "SET" && pathname.startsWith("/auth/set-password")) {
      return NextResponse.redirect(new URL("/dashboard", req.url))
    }
  }

  // Route-level access enforcement for authenticated users
  if (isLoggedIn && !pathname.startsWith("/api")) {
    if (!role) return NextResponse.redirect(new URL("/403?logout=1", req.url))

    // Check if user can access this route
    if (!canAccessRoute(role, pathname)) {
      return NextResponse.redirect(new URL(roleDefaultRedirect(role), req.url))
    }
  }

  return NextResponse.next()
})

export default proxy

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
}

