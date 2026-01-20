import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Super Admin") {
    // Privilege escalation attempt (wrong role for route space)
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "System Health", href: "/admin/super/dashboard", icon: "🧠" },
    { label: "User Directory", href: "/admin/super/users", icon: "👥" },
    { label: "Role Management", href: "/admin/super/roles", icon: "🧩" },
    { label: "Security Center", href: "/admin/super/security", icon: "🛡️" },
    { label: "Session Monitor", href: "/admin/super/sessions", icon: "🕵️" },
    { label: "Audit Logs", href: "/admin/super/audit", icon: "📜" },
    { label: "System Settings", href: "/admin/super/settings", icon: "⚙️" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Super Admin"
      brandSubtitle="Enterprise control plane"
      accentClassName="border-sky-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-sky-600/30" />}
      topbar={
        <RoleTopbar
          title="Super Admin Console"
          subtitle="Security, access governance, and system oversight"
          accentTextClassName="text-sky-600 dark:text-sky-400"
          actions={[
            { label: "Create user", href: "/admin/super/users?new=1", variant: "default" },
            { label: "Run security scan", href: "/admin/super/security?scan=1", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

