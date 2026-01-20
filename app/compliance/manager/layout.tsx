import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function ComplianceManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Compliance Manager" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Compliance Manager Dashboard", href: "/compliance/manager/dashboard", icon: "📌" },
    { label: "Approvals", href: "/compliance/approvals", icon: "✅" },
    { label: "Documents", href: "/compliance/documents", icon: "📋" },
    { label: "Export Cases", href: "/exports/cases", icon: "🧾" },
    { label: "Reports", href: "/reports", icon: "📈" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Compliance Manager"
      brandSubtitle="Risk & oversight"
      accentClassName="border-purple-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-purple-600/30" />}
      topbar={
        <RoleTopbar
          title="Compliance Manager"
          subtitle="Risk governance, audit oversight, and regulatory readiness"
          accentTextClassName="text-purple-600 dark:text-purple-400"
          actions={[
            { label: "Review approvals", href: "/compliance/approvals", variant: "default" },
            { label: "View reports", href: "/reports", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

