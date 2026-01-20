import type React from "react"
import { redirect } from "next/navigation"

import { AppShell, AppShellNav, type AppShellNavItem } from "@/components/layouts/app-shell"
import { RoleTopbar } from "@/components/layouts/role-topbar"
import { auth } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function ProducerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  if (session.user.role !== "Producer (Local Supplier)" && session.user.role !== "Super Admin") {
    redirect("/403?logout=1")
  }

  const nav: AppShellNavItem[] = [
    { label: "Producer Dashboard", href: "/producer/dashboard", icon: "🌾" },
    { label: "Production Uploads", href: "/producer/production-logs", icon: "📝" },
    { label: "Quality & Inventory", href: "/producer/inventory", icon: "📦" },
    { label: "Payment Status", href: "/producer/payments", icon: "💰" },
    { label: "Contracts", href: "/contracts", icon: "📄" },
  ]

  return (
    <AppShell
      brandTitle="ERMT • Producer Portal"
      brandSubtitle="Local supplier workspace"
      accentClassName="border-lime-700/40"
      sidebar={<AppShellNav items={nav} accentHoverClassName="hover:ring-1 hover:ring-lime-600/30" />}
      topbar={
        <RoleTopbar
          title="Producer (Local Supplier)"
          subtitle="Production uploads, quality status, and payment tracking"
          accentTextClassName="text-lime-700 dark:text-lime-400"
          actions={[
            { label: "Upload production", href: "/producer/production-logs/new", variant: "default" },
            { label: "View payments", href: "/producer/payments", variant: "outline" },
          ]}
        />
      }
    >
      {children}
    </AppShell>
  )
}

