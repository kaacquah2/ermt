import Link from "next/link"
import type React from "react"

import { cn } from "@/lib/utils"

export type AppShellNavItem = {
  label: string
  href: string
  icon?: React.ReactNode
}

export function AppShell({
  brandTitle,
  brandSubtitle,
  accentClassName,
  sidebar,
  topbar,
  children,
}: {
  brandTitle: string
  brandSubtitle?: string
  accentClassName?: string
  sidebar: React.ReactNode
  topbar: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex h-dvh">
      <aside
        className={cn(
          "w-72 border-r bg-slate-950 text-slate-100",
          "border-slate-800",
          accentClassName
        )}
      >
        <div className="px-6 py-5 border-b border-slate-800">
          <div className="text-lg font-semibold tracking-tight">{brandTitle}</div>
          {brandSubtitle ? (
            <div className="text-xs text-slate-400 mt-1">{brandSubtitle}</div>
          ) : null}
        </div>
        <div className="p-4">{sidebar}</div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <div className={cn("border-b bg-white dark:bg-slate-900", accentClassName)}>{topbar}</div>
        <main className="flex-1 overflow-auto bg-slate-50 dark:bg-slate-950 p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

export function AppShellNav({
  items,
  accentHoverClassName,
}: {
  items: AppShellNavItem[]
  accentHoverClassName?: string
}) {
  return (
    <nav className="space-y-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-200",
            "hover:bg-slate-900 hover:text-white transition-colors",
            accentHoverClassName
          )}
        >
          {item.icon ? <span className="text-base">{item.icon}</span> : null}
          <span className="truncate">{item.label}</span>
        </Link>
      ))}
    </nav>
  )
}

