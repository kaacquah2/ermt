import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function HROfficerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "HR Officer" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "HR Dashboard", href: "/hr/officer/dashboard", icon: "🧾" },
    { label: "Tasks", href: "/today", icon: "🧑‍💼" },
    { label: "Messages", href: "/messages", icon: "💬" },
    { label: "Notifications", href: "/notifications", icon: "🔔" },
    { label: "Contracts", href: "/contracts", icon: "📄" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • HR Officer"
      brandSubtitle="People operations workspace"
      accentClassName="border-rose-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-rose-600/30" />}
      topbar={
        <RoleTopbar
          title="HR Officer"
          subtitle="Onboarding, leave processing, and role assignment preparation"
          accentTextClassName="text-rose-600 dark:text-rose-400"
          actions={[
            { label: "Review tasks", href: "/today", variant: "default" },
            { label: "Contracts", href: "/contracts", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

