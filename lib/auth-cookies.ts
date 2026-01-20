import "server-only"

/**
 * NextAuth v5 / Auth.js session cookie compatibility.
 *
 * Depending on version/config, the session cookie name may be:
 * - `authjs.session-token` (Auth.js / NextAuth v5)
 * - `next-auth.session-token` (legacy)
 * and may also be prefixed with `__Secure-` in HTTPS contexts.
 *
 * We support both to keep enterprise session tracking and step-up auth stable
 * across environments.
 */
export function getAuthSessionTokenFromCookies(cookies: {
  get(name: string): { value: string } | undefined
}): string | null {
  return (
    cookies.get("authjs.session-token")?.value ||
    cookies.get("__Secure-authjs.session-token")?.value ||
    cookies.get("next-auth.session-token")?.value ||
    cookies.get("__Secure-next-auth.session-token")?.value ||
    null
  )
}

