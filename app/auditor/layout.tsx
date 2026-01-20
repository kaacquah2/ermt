import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function AuditorLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Auditor (Read-only)" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Audit Dashboard", href: "/auditor/dashboard", icon: "🔎" },
    { label: "Reports", href: "/reports", icon: "📈" },
    { label: "Export Cases (Read)", href: "/exports/cases", icon: "🧾" },
    { label: "Shipments (Read)", href: "/shipments", icon: "🚢" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Auditor"
      brandSubtitle="Read-only assurance"
      accentClassName="border-zinc-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-zinc-500/30" />}
      topbar={
        <RoleTopbar
          title="Auditor (Read-only)"
          subtitle="Audit trail, reports, and compliance evidence (read-only)"
          accentTextClassName="text-zinc-700 dark:text-zinc-200"
          actions={[{ label: "Export report", href: "/reports", variant: "default" }]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

