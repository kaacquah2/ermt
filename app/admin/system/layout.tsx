import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "System Admin" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Admin Dashboard", href: "/admin/system/dashboard", icon: "🧰" },
    { label: "User Provisioning", href: "/admin/users", icon: "👤" },
    { label: "Access Requests", href: "/admin/user-requests", icon: "📝" },
    { label: "Security Sessions", href: "/admin/security/sessions", icon: "🔐" },
    { label: "Password Policy", href: "/admin/security/password-policy", icon: "🔑" },
    { label: "System Settings", href: "/admin/settings", icon: "⚙️" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • System Admin"
      brandSubtitle="Provisioning & platform operations"
      accentClassName="border-indigo-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-indigo-600/30" />}
      topbar={
        <RoleTopbar
          title="System Administration"
          subtitle="User lifecycle, sessions, and configuration"
          accentTextClassName="text-indigo-600 dark:text-indigo-400"
          actions={[
            { label: "New user", href: "/admin/users?new=1", variant: "default" },
            { label: "Review requests", href: "/admin/user-requests", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

