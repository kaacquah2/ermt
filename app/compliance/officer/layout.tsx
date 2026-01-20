import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function ComplianceOfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Compliance Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Compliance Dashboard", href: "/compliance/officer/dashboard", icon: "🛡️" },
    { label: "Documents", href: "/compliance/documents", icon: "📋" },
    { label: "Approvals", href: "/compliance/approvals", icon: "✅" },
    { label: "Export Cases", href: "/exports/cases", icon: "🧾" },
    { label: "Reports", href: "/reports", icon: "📈" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Compliance Officer"
      brandSubtitle="Permits & verification"
      accentClassName="border-violet-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-violet-600/30" />}
      topbar={
        <RoleTopbar
          title="Compliance Officer"
          subtitle="Permits, risk checks, and audit trail integrity"
          accentTextClassName="text-violet-600 dark:text-violet-400"
          actions={[
            { label: "Review documents", href: "/compliance/documents", variant: "default" },
            { label: "Approvals", href: "/compliance/approvals", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

