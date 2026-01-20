import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function OperationsManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Operations Manager" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Ops Manager Dashboard", href: "/operations/manager/dashboard", icon: "📌" },
    { label: "Export Pipeline", href: "/exports/cases", icon: "🧮" },
    { label: "Approvals", href: "/contracts", icon: "✅" },
    { label: "Inventory", href: "/warehouse/dashboard", icon: "📦" },
    { label: "Risk & Alerts", href: "/reports", icon: "⚠️" },
    { label: "Performance", href: "/dashboard", icon: "📈" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Operations Manager"
      brandSubtitle="Control tower"
      accentClassName="border-teal-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-teal-600/30" />}
      topbar={
        <RoleTopbar
          title="Operations Manager"
          subtitle="Pipeline oversight, approvals, and operational risk"
          accentTextClassName="text-teal-600 dark:text-teal-400"
          actions={[
            { label: "Review approvals", href: "/contracts", variant: "default" },
            { label: "View risk", href: "/reports", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

