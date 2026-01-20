import type React from "react"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

/**
 * Route-group guard for `/hr/**`.
 *
 * Role-specific UIs:
 * - `/hr/officer/**` (HR Officer)
 * - `/hr/manager/**` (HR Manager)
 */
export default async function HRGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const r = session.user.role
  if (r !== "Super Admin" && r !== "HR Officer" && r !== "HR Manager") {
    redirect("/403?logout=1")
  }

  return <>{children}</>
}

