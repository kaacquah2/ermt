import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/operations/**`.
 *
 * Role-specific UIs:
 * - `/operations/officer/**` (Operations Officer)
 * - `/operations/manager/**` (Operations Manager)
 */
export default async function OperationsGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "Operations Officer" && r !== "Operations Manager") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

