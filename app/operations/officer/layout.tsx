import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function OperationsOfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Operations Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Ops Dashboard", href: "/operations/officer/dashboard", icon: "🧭" },
    { label: "Export Jobs", href: "/exports/cases", icon: "🧾" },
    { label: "Contracts", href: "/contracts", icon: "📄" },
    { label: "Shipments", href: "/shipments", icon: "🚢" },
    { label: "Warehouse", href: "/warehouse/dashboard", icon: "🏭" },
    { label: "Alerts", href: "/notifications", icon: "⏱️" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Operations Officer"
      brandSubtitle="Execution workspace"
      accentClassName="border-emerald-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-emerald-600/30" />}
      topbar={
        <RoleTopbar
          title="Operations Officer"
          subtitle="Export jobs, shipment status, and warehouse coordination"
          accentTextClassName="text-emerald-600 dark:text-emerald-400"
          actions={[
            { label: "New export case", href: "/exports/cases/new", variant: "default" },
            { label: "Create contract", href: "/contracts/new", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

