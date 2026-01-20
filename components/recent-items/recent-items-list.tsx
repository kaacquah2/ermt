"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { useRouter } from "next/navigation"
import { storage, STORAGE_KEYS } from "@/lib/storage"
import { LucideIcon } from "lucide-react"

export interface RecentItem {
  id: string
  type: "contract" | "shipment" | "invoice" | "buyer" | "producer"
  title: string
  subtitle?: string
  status?: string
  value?: string
  href: string
  timestamp: number
}

interface RecentItemsListProps {
  type: "contract" | "shipment" | "invoice" | "buyer" | "producer"
  title: string
  icon?: LucideIcon
  maxItems?: number
  viewAllHref?: string
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: {
    label: string
    onClick: () => void
  }
}

export function RecentItemsList({
  type,
  title,
  icon: Icon,
  maxItems = 5,
  viewAllHref,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: RecentItemsListProps) {
  const router = useRouter()
  const [items, setItems] = useState<RecentItem[]>([])

  useEffect(() => {
    const allRecent = storage.get<RecentItem[]>(STORAGE_KEYS.RECENT_ITEMS, []) || []
    const typeRecent = allRecent
      .filter(item => item.type === type)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, maxItems)
    setItems(typeRecent)
  }, [type, maxItems])

  const handleItemClick = (item: RecentItem) => {
    // Update recent items
    const allRecent = storage.get<RecentItem[]>(STORAGE_KEYS.RECENT_ITEMS, []) || []
    const updated = [
      { ...item, timestamp: Date.now() },
      ...allRecent.filter(i => i.id !== item.id || i.type !== item.type)
    ].slice(0, 50) // Keep last 50 items
    storage.set(STORAGE_KEYS.RECENT_ITEMS, updated)
    
    router.push(item.href)
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {Icon && <Icon className="h-5 w-5" />}
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            title={emptyTitle || `No recent ${type}s`}
            description={emptyDescription || `Your recently viewed ${type}s will appear here`}
            action={emptyAction}
            variant={type === "contract" ? "contracts" : type === "shipment" ? "shipments" : "default"}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          {Icon && <Icon className="h-5 w-5" />}
          {title}
        </CardTitle>
        {viewAllHref && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(viewAllHref)}
            className="text-xs"
          >
            View All
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={`${item.type}-${item.id}`}
              className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-all duration-200 hover:shadow-sm"
              onClick={() => handleItemClick(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  handleItemClick(item)
                }
              }}
              aria-label={`View ${item.title}`}
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
                    {item.subtitle}
                  </p>
                )}
                {item.value && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {item.value}
                  </p>
                )}
              </div>
              {item.status && (
                <StatusBadge status={item.status} className="ml-2 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// Hook to track recent items
export function useTrackRecentItem() {
  const trackItem = (item: Omit<RecentItem, "timestamp">) => {
    const allRecent = storage.get<RecentItem[]>(STORAGE_KEYS.RECENT_ITEMS, []) || []
    const updated = [
      { ...item, timestamp: Date.now() },
      ...allRecent.filter(i => i.id !== item.id || i.type !== item.type)
    ].slice(0, 50)
    storage.set(STORAGE_KEYS.RECENT_ITEMS, updated)
  }

  return { trackItem }
}
