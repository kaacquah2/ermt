"use client"

import { ReactNode } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { GripVertical, X, Eye, EyeOff } from "lucide-react"
import { cn } from "@/lib/utils"

export interface DashboardWidgetConfig {
  id: string
  title: string
  visible: boolean
  order: number
  size?: "sm" | "md" | "lg" | "xl"
}

interface DashboardWidgetProps {
  id: string
  title: string
  children: ReactNode
  config: DashboardWidgetConfig
  onToggleVisibility?: (id: string) => void
  onRemove?: (id: string) => void
  isDragging?: boolean
  className?: string
  size?: "sm" | "md" | "lg" | "xl"
}

export function DashboardWidget({
  id,
  title,
  children,
  config,
  onToggleVisibility,
  onRemove,
  isDragging = false,
  className,
  size = "md",
}: DashboardWidgetProps) {
  if (!config.visible) return null

  const sizeClasses = {
    sm: "col-span-1",
    md: "col-span-1 lg:col-span-2",
    lg: "col-span-1 lg:col-span-3",
    xl: "col-span-1 lg:col-span-4",
  }

  return (
    <Card
      className={cn(
        sizeClasses[size],
        "transition-all duration-300",
        isDragging && "opacity-50 scale-95",
        className
      )}
      data-widget-id={id}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="flex items-center gap-2">
          <GripVertical className="h-4 w-4 text-slate-400 cursor-move" />
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          {onToggleVisibility && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => onToggleVisibility(id)}
              aria-label={config.visible ? "Hide widget" : "Show widget"}
            >
              {config.visible ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </Button>
          )}
          {onRemove && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 text-slate-400 hover:text-destructive"
              onClick={() => onRemove(id)}
              aria-label="Remove widget"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
