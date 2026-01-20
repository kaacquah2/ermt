"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HelpCircle, ChevronDown, ChevronUp, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface HelpSection {
  title: string
  content: React.ReactNode
  defaultOpen?: boolean
}

interface ContextualHelpPanelProps {
  title?: string
  sections: HelpSection[]
  position?: "left" | "right" | "top" | "bottom"
  defaultOpen?: boolean
  collapsible?: boolean
  className?: string
}

export function ContextualHelpPanel({
  title = "Help & Information",
  sections,
  position = "right",
  defaultOpen = false,
  collapsible = true,
  className,
}: ContextualHelpPanelProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const [openSections, setOpenSections] = useState<Set<number>>(
    new Set(sections.map((_, i) => i).filter((i) => sections[i].defaultOpen))
  )

  const toggleSection = (index: number) => {
    const newOpen = new Set(openSections)
    if (newOpen.has(index)) {
      newOpen.delete(index)
    } else {
      newOpen.add(index)
    }
    setOpenSections(newOpen)
  }

  if (!collapsible) {
    return (
      <Card className={cn("w-full", className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {sections.map((section, index) => (
            <div key={index} className="space-y-2">
              <h4 className="font-semibold text-sm">{section.title}</h4>
              <div className="text-sm text-muted-foreground">
                {section.content}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    )
  }

  return (
    <div
      className={cn(
        "fixed z-40 transition-all duration-300",
        position === "right" && "right-0 top-0 h-full",
        position === "left" && "left-0 top-0 h-full",
        position === "top" && "top-0 left-0 w-full",
        position === "bottom" && "bottom-0 left-0 w-full",
        !isOpen && position === "right" && "translate-x-full",
        !isOpen && position === "left" && "-translate-x-full",
        !isOpen && position === "top" && "-translate-y-full",
        !isOpen && position === "bottom" && "translate-y-full",
        className
      )}
    >
      <Card className="h-full w-80 shadow-lg border-l">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="h-5 w-5" />
            {title}
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-9 w-9 touch-manipulation"
            aria-label="Close help panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-2 overflow-y-auto max-h-[calc(100vh-120px)]">
          {sections.map((section, index) => (
            <Collapsible
              key={index}
              open={openSections.has(index)}
              onOpenChange={() => toggleSection(index)}
            >
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  className="w-full justify-between font-semibold text-sm min-h-[44px] touch-manipulation"
                >
                  {section.title}
                  {openSections.has(index) ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-2 pl-4 pb-2">
                <div className="text-sm text-muted-foreground">
                  {section.content}
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

// Hook to toggle help panel
export function useHelpPanel() {
  const [isOpen, setIsOpen] = useState(false)

  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen(!isOpen),
  }
}

// Floating help button
export function HelpPanelTrigger({
  onClick,
  className,
}: {
  onClick: () => void
  className?: string
}) {
  return (
    <Button
      variant="outline"
      size="icon"
      onClick={onClick}
      className={cn(
        "fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50 touch-manipulation",
        className
      )}
      aria-label="Open help panel"
    >
      <HelpCircle className="h-6 w-6" />
    </Button>
  )
}
