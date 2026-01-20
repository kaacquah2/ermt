import { auth } from "@/lib/auth"
import { roleHomePath } from "@/lib/roles"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

/**
 * Legacy dashboard route.
 *
 * This app enforces STRICT role-based dashboards under:
 * `/admin/**`, `/hr/**`, `/finance/**`, `/operations/**`, `/compliance/**`,
 * `/logistics/**`, `/producer/**`, `/buyer/**`, `/auditor/**`.
 */
export default async function DashboardRedirectPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")
  redirect(roleHomePath(session.user.role))
}
