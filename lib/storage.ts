/**
 * LocalStorage utilities for persisting user preferences
 */

const STORAGE_PREFIX = "export-platform-"

export const storage = {
  get: <T>(key: string, defaultValue?: T): T | null => {
    if (typeof window === "undefined") return defaultValue ?? null
    
    try {
      const item = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`)
      return item ? JSON.parse(item) : (defaultValue ?? null)
    } catch (error) {
      console.error(`Error reading from localStorage for key "${key}":`, error)
      return defaultValue ?? null
    }
  },

  set: <T>(key: string, value: T): void => {
    if (typeof window === "undefined") return
    
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value))
    } catch (error) {
      console.error(`Error writing to localStorage for key "${key}":`, error)
    }
  },

  remove: (key: string): void => {
    if (typeof window === "undefined") return
    
    try {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${key}`)
    } catch (error) {
      console.error(`Error removing from localStorage for key "${key}":`, error)
    }
  },

  clear: (): void => {
    if (typeof window === "undefined") return
    
    try {
      Object.keys(window.localStorage)
        .filter(key => key.startsWith(STORAGE_PREFIX))
        .forEach(key => window.localStorage.removeItem(key))
    } catch (error) {
      console.error("Error clearing localStorage:", error)
    }
  },
}

// Specific storage keys
export const STORAGE_KEYS = {
  DASHBOARD_LAYOUT: "dashboard-layout",
  DASHBOARD_WIDGETS: "dashboard-widgets",
  TABLE_COLUMNS: "table-columns",
  SAVED_FILTERS: "saved-filters",
  FAVORITES: "favorites",
  RECENT_ITEMS: "recent-items",
} as const
