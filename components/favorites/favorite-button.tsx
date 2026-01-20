"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { storage, STORAGE_KEYS } from "@/lib/storage"

interface FavoriteButtonProps {
  itemId: string
  itemType: "contract" | "shipment" | "invoice" | "buyer" | "producer"
  className?: string
  size?: "sm" | "md" | "lg"
}

export function FavoriteButton({
  itemId,
  itemType,
  className,
  size = "md",
}: FavoriteButtonProps) {
  const [isFavorite, setIsFavorite] = useState(false)

  useEffect(() => {
    const favorites = storage.get<Record<string, string[]>>(STORAGE_KEYS.FAVORITES, {}) || {}
    const typeFavorites = favorites[itemType] || []
    setIsFavorite(typeFavorites.includes(itemId))
  }, [itemId, itemType])

  const toggleFavorite = () => {
    const favorites = storage.get<Record<string, string[]>>(STORAGE_KEYS.FAVORITES, {}) || {}
    const typeFavorites = favorites[itemType] || []
    
    if (isFavorite) {
      favorites[itemType] = typeFavorites.filter(id => id !== itemId)
    } else {
      favorites[itemType] = [...typeFavorites, itemId]
    }
    
    storage.set(STORAGE_KEYS.FAVORITES, favorites)
    setIsFavorite(!isFavorite)
  }

  const sizeClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  }

  const iconSizes = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleFavorite}
      className={cn(
        sizeClasses[size],
        "p-0 hover:bg-transparent",
        isFavorite && "text-amber-500 hover:text-amber-600",
        !isFavorite && "text-slate-400 hover:text-amber-500",
        className
      )}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
    >
      <Star
        className={cn(
          iconSizes[size],
          "transition-all duration-200",
          isFavorite ? "fill-current" : "fill-none"
        )}
      />
    </Button>
  )
}

export function useFavorites(itemType: "contract" | "shipment" | "invoice" | "buyer" | "producer") {
  const [favorites, setFavorites] = useState<string[]>([])

  useEffect(() => {
    const allFavorites = storage.get<Record<string, string[]>>(STORAGE_KEYS.FAVORITES, {}) || {}
    setFavorites(allFavorites[itemType] || [])
  }, [itemType])

  const isFavorite = (itemId: string) => favorites.includes(itemId)

  return { favorites, isFavorite }
}
