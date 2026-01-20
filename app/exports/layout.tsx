import "server-only"

import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { hasPermission } from "@/lib/rbac"
import { roleHomePath } from "@/lib/roles"

export const dynamic = "force-dynamic"

/**
 * Legacy module route guard for `/exports/**`.
 *
 * Preserved for backward compatibility (role dashboards link here), but must be
 * protected by server-side authorization.
 */
export default async function ExportsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (!hasPermission(session.user.role, "view-export-cases")) {
    redirect(roleHomePath(session.user.role))
  }

  return <>{children}</>
}

