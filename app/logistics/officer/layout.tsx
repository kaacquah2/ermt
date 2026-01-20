import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function LogisticsOfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Logistics Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Logistics Dashboard", href: "/logistics/officer/dashboard", icon: "📍" },
    { label: "Shipment Tracking", href: "/logistics/tracking", icon: "🚢" },
    { label: "Ports & Routes", href: "/logistics/ports", icon: "🌍" },
    { label: "Shipments", href: "/shipments", icon: "📄" },
    { label: "Notifications", href: "/notifications", icon: "⏱️" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Logistics Officer"
      brandSubtitle="Shipping & tracking"
      accentClassName="border-blue-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-blue-600/30" />}
      topbar={
        <RoleTopbar
          title="Logistics Officer"
          subtitle="Shipment tracking, port clearance coordination, and delay resolution"
          accentTextClassName="text-blue-600 dark:text-blue-400"
          actions={[
            { label: "Track shipment", href: "/logistics/tracking", variant: "default" },
            { label: "Delay alerts", href: "/notifications", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

