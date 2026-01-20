"use client"

import Link from "next/link"
import { useSession } from "next-auth/react"
import { roleNavigation } from "@/lib/config/navigation"
import { SignOutButton } from "./sign-out-button"
import { PendingApprovalsBadge } from "@/components/pending-approvals-badge"
import { usePermissions } from "@/hooks/use-permissions"

export function Sidebar() {
  const { data: session } = useSession()
  const { canAccess, has, userRole } = usePermissions()
  const allNavItems = userRole ? roleNavigation[userRole] : []

  // Defense-in-depth: require both route access AND at least one permission (when specified).
  const navItems = allNavItems.filter((item) => {
    if (!canAccess(item.href)) return false
    if (!item.permissions || item.permissions.length === 0) return true
    return item.permissions.some((p) => has(p))
  })

  const userName = session?.user?.name || "User"
  const userRoleDisplay = session?.user?.role || "User"

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-700 h-screen overflow-y-auto flex flex-col animate-slide-in-left transition-smooth">
      <div className="p-6 border-b border-slate-700 animate-fade-in-down">
        <h1 className="text-xl font-bold text-white mb-2 bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
          ERMT Platform
        </h1>
        <p className="text-sm text-slate-400">Export Resource Management</p>
      </div>

      <nav className="p-4 flex-1">
        {navItems.map((item, index) => {
          const dataAttr = item.href.endsWith("/dashboard")
            ? "dashboard"
            : item.href === "/contracts"
              ? "contracts"
              : item.href === "/shipments"
                ? "shipments"
                : item.href.startsWith("/finance")
                  ? "finance"
                  : item.href === "/buyers" || item.href === "/producers"
                    ? "entities"
                    : item.href.startsWith("/settings")
                      ? "settings"
                      : null

          return (
            <Link
              key={item.href}
              href={item.href}
              data-onboarding={dataAttr}
              className={`block px-4 py-3 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-all duration-200 mb-2 relative min-h-[44px] touch-manipulation hover:translate-x-1 hover:shadow-lg group animate-fade-in-up`}
              style={{ animationDelay: `${index * 0.05}s` }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <span className="mr-2 transition-transform duration-200 group-hover:scale-110">{item.icon}</span>
                  <span className="transition-all duration-200">{item.label}</span>
                </div>
                {item.href === "/compliance/approvals" && (
                  <PendingApprovalsBadge className="ml-2" showCount={false} />
                )}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-700 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-cyan-400 shadow-lg transition-transform duration-300 hover:scale-110" />
          <div className="flex-1">
            <p className="text-sm font-medium text-white">{userName}</p>
            <p className="text-xs text-slate-400 capitalize">{userRoleDisplay}</p>
          </div>
        </div>
        <SignOutButton />
      </div>
    </aside>
  )
}
