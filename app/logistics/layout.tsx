import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/logistics/**`.
 *
 * Role-specific UIs:
 * - `/logistics/officer/**` (Logistics Officer)
 * - `/logistics/warehouse/**` (Warehouse Officer)
 */
export default async function LogisticsGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "Logistics Officer" && r !== "Warehouse Officer") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

