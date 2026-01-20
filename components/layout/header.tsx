"use client"

import { useSession } from "next-auth/react"
import Link from "next/link"
import { SignOutButton } from "./sign-out-button"
import { ThemeToggle } from "@/components/theme-toggle"
import { HeaderNotifications } from "./header-notifications"
import { LanguageSelector } from "@/components/language-selector"

export function Header() {
  const { data: session } = useSession()

  return (
    <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-4 flex justify-between items-center shadow-sm animate-fade-in-down transition-smooth">
      <div className="animate-slide-in-right">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
          ERMT Platform
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Welcome back, {session?.user?.name || session?.user?.email || "User"}
        </p>
      </div>
      <div className="flex items-center gap-4 animate-fade-in-up">
        <LanguageSelector />
        <ThemeToggle />
        <HeaderNotifications />
        <Link
          href="/settings"
          aria-label="Settings"
          className="inline-flex items-center justify-center p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all duration-200 hover:scale-110 hover:rotate-90 focus-ring"
        >
          <span className="text-xl">⚙️</span>
        </Link>
        <SignOutButton />
      </div>
    </header>
  )
}
