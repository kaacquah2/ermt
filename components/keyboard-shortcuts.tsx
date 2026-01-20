"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import { useToast } from "@/hooks/use-toast"

interface KeyboardShortcut {
  keys: string[]
  description: string
  category: string
  action: () => void
  global?: boolean // If true, works from anywhere
}

interface KeyboardShortcutsProps {
  shortcuts?: KeyboardShortcut[]
  showHelpKey?: string
}

const defaultShortcuts: Omit<KeyboardShortcut, "action">[] = [
  {
    keys: ["?"],
    description: "Show keyboard shortcuts",
    category: "General",
  },
  {
    keys: ["Ctrl", "K"],
    description: "Open command palette",
    category: "General",
  },
  {
    keys: ["Ctrl", "/"],
    description: "Toggle sidebar",
    category: "Navigation",
  },
  {
    keys: ["G", "D"],
    description: "Go to Dashboard",
    category: "Navigation",
  },
  {
    keys: ["G", "C"],
    description: "Go to Contracts",
    category: "Navigation",
  },
  {
    keys: ["G", "S"],
    description: "Go to Shipments",
    category: "Navigation",
  },
  {
    keys: ["G", "I"],
    description: "Go to Invoices",
    category: "Navigation",
  },
  {
    keys: ["G", "B"],
    description: "Go to Buyers",
    category: "Navigation",
  },
  {
    keys: ["G", "P"],
    description: "Go to Producers",
    category: "Navigation",
  },
  {
    keys: ["N", "C"],
    description: "New Contract",
    category: "Actions",
  },
  {
    keys: ["N", "S"],
    description: "New Shipment",
    category: "Actions",
  },
  {
    keys: ["N", "I"],
    description: "New Invoice",
    category: "Actions",
  },
  {
    keys: ["/"],
    description: "Focus search",
    category: "Actions",
  },
  {
    keys: ["Esc"],
    description: "Close dialog / Cancel",
    category: "General",
  },
]

export function KeyboardShortcuts({
  shortcuts = [],
  showHelpKey = "?",
}: KeyboardShortcutsProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  // Create action map for default shortcuts
  const defaultActions: Record<string, () => void> = {
    "show-help": () => setIsOpen(true),
    "command-palette": () => setCommandPaletteOpen(true),
    "toggle-sidebar": () => {
      // Toggle sidebar if available
      const event = new CustomEvent("toggle-sidebar")
      window.dispatchEvent(event)
    },
    "go-dashboard": () => router.push("/dashboard"),
    "go-contracts": () => router.push("/contracts"),
    "go-shipments": () => router.push("/shipments"),
    "go-invoices": () => router.push("/finance/invoices"),
    "go-buyers": () => router.push("/buyers"),
    "go-producers": () => router.push("/producers"),
    "new-contract": () => router.push("/contracts/new"),
    "new-shipment": () => router.push("/shipments/new"),
    "new-invoice": () => router.push("/finance/invoices/new"),
    "focus-search": () => {
      const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search"]') as HTMLInputElement
      searchInput?.focus()
    },
  }

  const allShortcuts: KeyboardShortcut[] = [
    ...defaultShortcuts.map((s, i) => ({
      ...s,
      action: defaultActions[Object.keys(defaultActions)[i]] || (() => {}),
    })),
    ...shortcuts,
  ]

  useEffect(() => {
    const pressedKeys = new Set<string>()
    let sequence: string[] = []
    let sequenceTimeout: NodeJS.Timeout

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        // Allow Esc and ? even in inputs
        if (e.key === "Escape") {
          setIsOpen(false)
          setCommandPaletteOpen(false)
        }
        if (e.key === showHelpKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
          setIsOpen(true)
        }
        return
      }

      const key = e.key.toLowerCase()
      const isModifier = ["control", "meta", "alt", "shift"].includes(key)

      if (isModifier) {
        pressedKeys.add(key)
        return
      }

      // Handle single key shortcuts
      if (key === showHelpKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setIsOpen(true)
        return
      }

      if (key === "escape") {
        setIsOpen(false)
        setCommandPaletteOpen(false)
        return
      }

      // Handle Ctrl/Cmd + K for command palette
      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault()
        setCommandPaletteOpen(true)
        return
      }

      // Handle Ctrl/Cmd + / for sidebar toggle
      if ((e.ctrlKey || e.metaKey) && key === "/") {
        e.preventDefault()
        const event = new CustomEvent("toggle-sidebar")
        window.dispatchEvent(event)
        return
      }

      // Handle sequence shortcuts (e.g., G then D)
      sequence.push(key)
      clearTimeout(sequenceTimeout)

      sequenceTimeout = setTimeout(() => {
        const seq = sequence.join("")
        const shortcut = allShortcuts.find((s) => {
          if (s.keys.length === 1) return false
          const shortcutSeq = s.keys
            .map((k) => k.toLowerCase().replace("ctrl", "control"))
            .join("")
          return shortcutSeq === seq
        })

        if (shortcut) {
          e.preventDefault()
          shortcut.action()
          sequence = []
        } else {
          sequence = []
        }
      }, 500)

      // Handle single key shortcuts
      const singleKeyShortcut = allShortcuts.find(
        (s) =>
          s.keys.length === 1 &&
          s.keys[0].toLowerCase() === key &&
          !s.keys[0].includes("Ctrl") &&
          !s.keys[0].includes("Meta")
      )

      if (singleKeyShortcut) {
        e.preventDefault()
        singleKeyShortcut.action()
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      pressedKeys.delete(key)
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
      clearTimeout(sequenceTimeout)
    }
  }, [allShortcuts, showHelpKey])

  const shortcutsByCategory = allShortcuts.reduce(
    (acc, shortcut) => {
      if (!acc[shortcut.category]) {
        acc[shortcut.category] = []
      }
      acc[shortcut.category].push(shortcut)
      return acc
    },
    {} as Record<string, KeyboardShortcut[]>
  )

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>
              Use these keyboard shortcuts to navigate and perform actions
              quickly.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 mt-4">
            {Object.entries(shortcutsByCategory).map(([category, items]) => (
              <div key={category}>
                <h3 className="text-sm font-semibold mb-3">{category}</h3>
                <div className="space-y-2">
                  {items.map((shortcut, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between py-2 border-b last:border-0"
                    >
                      <span className="text-sm text-muted-foreground">
                        {shortcut.description}
                      </span>
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, keyIndex) => (
                          <span key={keyIndex} className="flex items-center gap-1">
                            {keyIndex > 0 && (
                              <span className="text-muted-foreground">+</span>
                            )}
                            <Kbd>
                              {key === "Ctrl" && navigator.platform.includes("Mac")
                                ? "⌘"
                                : key}
                            </Kbd>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Command Palette */}
      <CommandDialog
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        title="Command Palette"
        description="Type a command or search..."
      >
        <CommandInput placeholder="Type a command or search..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {Object.entries(shortcutsByCategory).map(([category, items]) => (
            <CommandGroup key={category} heading={category}>
              {items.map((shortcut, index) => (
                <CommandItem
                  key={index}
                  onSelect={() => {
                    shortcut.action()
                    setCommandPaletteOpen(false)
                  }}
                  className="min-h-[44px] touch-manipulation"
                >
                  <div className="flex items-center justify-between w-full">
                    <span>{shortcut.description}</span>
                    <div className="flex items-center gap-1">
                      {shortcut.keys.map((key, keyIndex) => (
                        <span key={keyIndex} className="flex items-center gap-1">
                          {keyIndex > 0 && (
                            <span className="text-muted-foreground">+</span>
                          )}
                          <Kbd>
                            {key === "Ctrl" && navigator.platform.includes("Mac")
                              ? "⌘"
                              : key}
                          </Kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  )
}
