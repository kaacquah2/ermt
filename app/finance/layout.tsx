import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/finance/**`.
 *
 * Role-specific UIs:
 * - `/finance/officer/**` (Finance Officer)
 * - `/finance/manager/**` (Finance Manager)
 */
export default async function FinanceGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "Finance Officer" && r !== "Finance Manager") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

