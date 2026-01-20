import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/admin/**`.
 *
 * This layout intentionally does NOT render any shared UI shell.
 * Role-specific UIs are implemented under:
 * - `/admin/super/**` (Super Admin)
 * - `/admin/system/**` (System Admin)
 */
export default async function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "System Admin") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

