"use client"

import { AlertCircle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ErrorStateIllustration } from "@/components/illustrations/error-state-illustration"

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  className?: string
  variant?: "default" | "network" | "server" | "not-found"
  useIllustration?: boolean
}

export function ErrorState({
  title = "Something went wrong",
  description = "We encountered an error while loading this content. Please try again.",
  onRetry,
  className,
  variant = "default",
  useIllustration = true,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center transition-all duration-300",
        className
      )}
    >
      {useIllustration ? (
        <div className="mb-6 transition-transform duration-300 hover:scale-105">
          <ErrorStateIllustration variant={variant} className="text-red-200 dark:text-red-900/30" />
        </div>
      ) : (
        <div className="mb-4 rounded-full bg-red-100 dark:bg-red-900/20 p-4 transition-all duration-300 hover:scale-110 hover:bg-red-200 dark:hover:bg-red-900/30">
          <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-400 transition-colors duration-300" />
        </div>
      )}
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2 transition-colors duration-300">
        {title}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mb-6 transition-colors duration-300">
        {description}
      </p>
      {onRetry && (
        <Button 
          onClick={onRetry} 
          variant="outline"
          className="transition-all duration-300 hover:scale-105 active:scale-95 hover:bg-red-50 dark:hover:bg-red-900/20 hover:border-red-300 dark:hover:border-red-800"
        >
          <RefreshCw className="h-4 w-4 mr-2 transition-transform duration-300 group-hover:rotate-180" />
          Try Again
        </Button>
      )}
    </div>
  )
}
