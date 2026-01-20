import { auth } from "@/lib/auth"
import { roleHomePath } from "@/lib/roles"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

/**
 * Legacy "Today" route.
 *
 * Daily work queues are now role-owned and live inside each role space.
 * This route remains only as a redirect for backwards compatibility.
 */
export default async function TodayRedirectPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  redirect(roleHomePath(session.user.role))
}

