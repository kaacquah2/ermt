"use client"

import { useEffect } from "react"

import { ErrorState } from "@/components/error-state"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log for observability; replace with real telemetry integration later.
    console.error("Route error:", error)
  }, [error])

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <ErrorState
        title="We hit an unexpected error"
        description={
          error?.digest
            ? `Please try again. If the issue persists, share this reference with support: ${error.digest}`
            : "Please try again. If the issue persists, contact your System Administrator."
        }
        onRetry={reset}
        variant="server"
      />
    </div>
  )
}

