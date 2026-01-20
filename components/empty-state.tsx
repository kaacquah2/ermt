"use client"

import { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EmptyStateIllustration } from "@/components/illustrations/empty-state-illustration"

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
  variant?: "default" | "documents" | "contracts" | "shipments" | "invoices" | "users"
  useIllustration?: boolean
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  variant = "default",
  useIllustration = true,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center transition-all duration-300",
        className
      )}
    >
      {useIllustration ? (
        <div className="mb-6 transition-transform duration-300 hover:scale-105">
          <EmptyStateIllustration variant={variant} className="text-slate-300 dark:text-slate-700" />
        </div>
      ) : Icon ? (
        <div className="mb-4 rounded-full bg-slate-100 dark:bg-slate-800 p-4 transition-all duration-300 hover:scale-110 hover:bg-slate-200 dark:hover:bg-slate-700">
          <Icon className="h-8 w-8 text-slate-400 dark:text-slate-500 transition-colors duration-300" />
        </div>
      ) : null}
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2 transition-colors duration-300">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mb-6 transition-colors duration-300">
          {description}
        </p>
      )}
      {action && (
        <Button 
          onClick={action.onClick} 
          variant="default"
          className="transition-all duration-300 hover:scale-105 active:scale-95"
        >
          {action.label}
        </Button>
      )}
    </div>
  )
}
