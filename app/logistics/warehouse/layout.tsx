import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function WarehouseOfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Warehouse Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Warehouse Dashboard", href: "/logistics/warehouse/dashboard", icon: "🏭" },
    { label: "Intakes", href: "/warehouse/intakes", icon: "📥" },
    { label: "Batches & QR", href: "/warehouse/batches", icon: "🏷️" },
    { label: "Inventory Movements", href: "/warehouse/dashboard", icon: "📦" },
    { label: "Shrinkage & Adjustments", href: "/warehouse/shrinkage", icon: "📉" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Warehouse Officer"
      brandSubtitle="Warehouse operations"
      accentClassName="border-slate-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-slate-400/30" />}
      topbar={
        <RoleTopbar
          title="Warehouse Officer"
          subtitle="Intakes, batches, QR traceability, and shrinkage control"
          accentTextClassName="text-slate-700 dark:text-slate-200"
          actions={[
            { label: "New intake", href: "/warehouse/intakes?new=1", variant: "default" },
            { label: "Scan batch", href: "/warehouse/batches?scan=1", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

