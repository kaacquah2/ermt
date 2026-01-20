import "server-only"

import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { hasPermission } from "@/lib/rbac"
import { roleHomePath } from "@/lib/roles"

export const dynamic = "force-dynamic"

/**
 * Legacy module route guard for `/warehouse/**`.
 *
 * `/warehouse/**` exists as a compatibility surface; strict role-owned warehouse
 * dashboards also exist under `/logistics/warehouse/**`.
 *
 * Guard by permission to avoid breaking legitimate cross-functional access
 * while preventing unauthorized browsing of operational data.
 */
export default async function WarehouseLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const allowed =
    hasPermission(session.user.role, "view-warehouse-intakes") ||
    hasPermission(session.user.role, "view-warehouse-reports") ||
    hasPermission(session.user.role, "view-warehouses") ||
    hasPermission(session.user.role, "manage-warehouses")

  if (!allowed) {
    redirect(roleHomePath(session.user.role))
  }

  return <>{children}</>
}

