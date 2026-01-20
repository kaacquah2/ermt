"use client"

import { useEffect } from "react"

import { ErrorState } from "@/components/error-state"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Global error:", error)
  }, [error])

  return (
    <html lang="en">
      <body className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="min-h-dvh flex items-center justify-center p-6">
          <div className="w-full max-w-2xl">
            <ErrorState
              title="System error"
              description={
                error?.digest
                  ? `A critical error occurred. Share this reference with support: ${error.digest}`
                  : "A critical error occurred. Please contact your System Administrator."
              }
              onRetry={reset}
              variant="server"
            />
          </div>
        </div>
      </body>
    </html>
  )
}

