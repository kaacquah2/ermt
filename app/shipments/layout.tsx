import "server-only"

import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { hasPermission } from "@/lib/rbac"
import { roleHomePath } from "@/lib/roles"

export const dynamic = "force-dynamic"

/**
 * Legacy module route guard for `/shipments/**`.
 */
export default async function ShipmentsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (!hasPermission(session.user.role, "view-shipments")) {
    redirect(roleHomePath(session.user.role))
  }

  return <>{children}</>
}

