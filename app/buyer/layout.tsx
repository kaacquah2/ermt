import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Foreign Buyer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Buyer Dashboard", href: "/buyer/dashboard", icon: "🌐" },
    { label: "Contracts", href: "/buyer/orders", icon: "📄" },
    { label: "Shipment Tracking", href: "/buyer/dashboard#tracking", icon: "🚢" },
    { label: "Invoices", href: "/buyer/invoices", icon: "🧾" },
    { label: "Documents", href: "/buyer/dashboard#documents", icon: "📎" },
    { label: "Marketplace", href: "/buyer/commodities", icon: "🛍️" },
    { label: "Escrow", href: "/buyer/escrow", icon: "🏦" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Buyer Portal"
      brandSubtitle="Foreign buyer workspace"
      accentClassName="border-cyan-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-cyan-600/30" />}
      topbar={
        <RoleTopbar
          title="Foreign Buyer"
          subtitle="Contracts, tracking, invoices, and documents"
          accentTextClassName="text-cyan-700 dark:text-cyan-400"
          actions={[
            { label: "View contracts", href: "/buyer/orders", variant: "default" },
            { label: "Invoices", href: "/buyer/invoices", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

