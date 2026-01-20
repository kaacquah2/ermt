import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function HRManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "HR Manager" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "HR Manager Dashboard", href: "/hr/manager/dashboard", icon: "📌" },
    { label: "Approvals", href: "/today", icon: "✅" },
    { label: "Reports", href: "/reports", icon: "📈" },
    { label: "Staff Overview", href: "/hr/manager/dashboard", icon: "👥" },
    { label: "Contract Risk", href: "/contracts", icon: "⚠️" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • HR Manager"
      brandSubtitle="Approvals & governance"
      accentClassName="border-fuchsia-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-fuchsia-600/30" />}
      topbar={
        <RoleTopbar
          title="HR Manager"
          subtitle="Approvals, governance, and HR risk oversight"
          accentTextClassName="text-fuchsia-600 dark:text-fuchsia-400"
          actions={[
            { label: "Review tasks", href: "/today", variant: "default" },
            { label: "View reports", href: "/reports", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

