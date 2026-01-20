"use client"

import Link from "next/link"

import { SignOutButton } from "@/components/layout/sign-out-button"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type TopbarAction = {
  label: string
  href: string
  variant?: "default" | "secondary" | "outline" | "ghost"
}

export function RoleTopbar({
  title,
  subtitle,
  accentTextClassName,
  actions,
}: {
  title: string
  subtitle?: string
  accentTextClassName?: string
  actions?: TopbarAction[]
}) {
  return (
    <header className="px-6 py-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className={cn("text-lg font-semibold truncate", accentTextClassName)}>{title}</div>
        {subtitle ? <div className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</div> : null}
      </div>

      <div className="flex items-center gap-2 flex-wrap justify-end">
        {(actions || []).map((a) => (
          <Button key={a.href} asChild size="sm" variant={a.variant || "outline"}>
            <Link href={a.href}>{a.label}</Link>
          </Button>
        ))}
        <ThemeToggle />
        <SignOutButton />
      </div>
    </header>
  )
}

