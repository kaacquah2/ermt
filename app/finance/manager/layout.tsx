import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function FinanceManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Finance Manager" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Finance Manager Dashboard", href: "/finance/manager/dashboard", icon: "📌" },
    { label: "Approvals", href: "/contracts", icon: "🧑‍🤝‍🧑" },
    { label: "FX & Exposure", href: "/finance/fx-conversions", icon: "💱" },
    { label: "Revenue & AR", href: "/finance/summary", icon: "📈" },
    { label: "Audit Readouts", href: "/reports", icon: "🔍" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Finance Manager"
      brandSubtitle="Controls & approvals"
      accentClassName="border-orange-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-orange-600/30" />}
      topbar={
        <RoleTopbar
          title="Finance Manager"
          subtitle="Approvals, exposure management, and financial controls"
          accentTextClassName="text-orange-700 dark:text-orange-400"
          actions={[
            { label: "Review approvals", href: "/contracts", variant: "default" },
            { label: "Export reports", href: "/reports", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

