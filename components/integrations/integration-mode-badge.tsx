"use client"

import { Badge } from "@/components/ui/badge"
import { AlertCircle, CheckCircle2 } from "lucide-react"

interface IntegrationModeBadgeProps {
  mode: 'Sandbox' | 'Production'
  providerName?: string
  className?: string
}

/**
 * Integration Mode Badge
 * 
 * Displays whether integrations are running in Sandbox (mock) or Production mode.
 * This helps users understand when they're using mock vs real services.
 */
export function IntegrationModeBadge({ 
  mode, 
  providerName,
  className 
}: IntegrationModeBadgeProps) {
  const isSandbox = mode === 'Sandbox'
  
  return (
    <Badge
      variant={isSandbox ? "secondary" : "default"}
      className={`flex items-center gap-1.5 ${className || ''}`}
    >
      {isSandbox ? (
        <>
          <AlertCircle className="h-3 w-3" />
          <span>Sandbox Mode</span>
        </>
      ) : (
        <>
          <CheckCircle2 className="h-3 w-3" />
          <span>Production Mode</span>
        </>
      )}
      {providerName && (
        <span className="text-xs opacity-70">({providerName})</span>
      )}
    </Badge>
  )
}
