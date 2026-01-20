import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function FinanceOfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Finance Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Finance Dashboard", href: "/finance/officer/dashboard", icon: "💳" },
    { label: "Payments", href: "/finance/payments", icon: "⏳" },
    { label: "Invoices", href: "/finance/invoices", icon: "🧾" },
    { label: "FX Conversions", href: "/finance/fx-conversions", icon: "💱" },
    { label: "Financial Summary", href: "/finance/summary", icon: "📒" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Finance Officer"
      brandSubtitle="Payments & receivables"
      accentClassName="border-amber-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-amber-600/30" />}
      topbar={
        <RoleTopbar
          title="Finance Officer"
          subtitle="Payments execution, invoicing, and reconciliation"
          accentTextClassName="text-amber-700 dark:text-amber-400"
          actions={[
            { label: "New invoice", href: "/finance/invoices?new=1", variant: "default" },
            { label: "Process payment", href: "/finance/payments", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

