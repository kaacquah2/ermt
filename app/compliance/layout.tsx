import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/compliance/**`.
 *
 * Role-specific UIs:
 * - `/compliance/officer/**` (Compliance Officer)
 * - `/compliance/manager/**` (Compliance Manager)
 */
export default async function ComplianceGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "Compliance Officer" && r !== "Compliance Manager") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

