"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { GripVertical, Settings } from "lucide-react"
import { DashboardWidgetConfig } from "./dashboard-widget"
import { storage, STORAGE_KEYS } from "@/lib/storage"

interface DashboardCustomizerProps {
  widgets: DashboardWidgetConfig[]
  onWidgetsChange: (widgets: DashboardWidgetConfig[]) => void
}

export function DashboardCustomizer({
  widgets,
  onWidgetsChange,
}: DashboardCustomizerProps) {
  const [open, setOpen] = useState(false)
  const [localWidgets, setLocalWidgets] = useState<DashboardWidgetConfig[]>(widgets)

  useEffect(() => {
    setLocalWidgets(widgets)
  }, [widgets])

  const handleToggleVisibility = (id: string) => {
    const updated = localWidgets.map((w) =>
      w.id === id ? { ...w, visible: !w.visible } : w
    )
    setLocalWidgets(updated)
  }

  const handleMoveUp = (index: number) => {
    if (index === 0) return
    const updated = [...localWidgets]
    ;[updated[index - 1], updated[index]] = [updated[index], updated[index - 1]]
    updated[index - 1].order = index - 1
    updated[index].order = index
    setLocalWidgets(updated)
  }

  const handleMoveDown = (index: number) => {
    if (index === localWidgets.length - 1) return
    const updated = [...localWidgets]
    ;[updated[index], updated[index + 1]] = [updated[index + 1], updated[index]]
    updated[index].order = index
    updated[index + 1].order = index + 1
    setLocalWidgets(updated)
  }

  const handleSave = () => {
    onWidgetsChange(localWidgets)
    storage.set(STORAGE_KEYS.DASHBOARD_WIDGETS, localWidgets)
    setOpen(false)
  }

  const handleReset = () => {
    const defaultWidgets = widgets.map((w, i) => ({
      ...w,
      visible: true,
      order: i,
    }))
    setLocalWidgets(defaultWidgets)
    storage.remove(STORAGE_KEYS.DASHBOARD_WIDGETS)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Settings className="h-4 w-4" />
          Customize
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize Dashboard</DialogTitle>
          <DialogDescription>
            Show or hide widgets and reorder them to match your workflow
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {localWidgets
            .sort((a, b) => a.order - b.order)
            .map((widget, index) => (
              <div
                key={widget.id}
                className="flex items-center gap-4 p-4 border rounded-lg"
              >
                <GripVertical className="h-5 w-5 text-slate-400 cursor-move" />
                <Checkbox
                  checked={widget.visible}
                  onCheckedChange={() => handleToggleVisibility(widget.id)}
                  id={widget.id}
                />
                <label
                  htmlFor={widget.id}
                  className="flex-1 cursor-pointer font-medium"
                >
                  {widget.title}
                </label>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0}
                    className="h-8 w-8 p-0"
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleMoveDown(index)}
                    disabled={index === localWidgets.length - 1}
                    className="h-8 w-8 p-0"
                  >
                    ↓
                  </Button>
                </div>
              </div>
            ))}
        </div>
        <div className="flex justify-between">
          <Button variant="outline" onClick={handleReset}>
            Reset to Default
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
