"use client"

/**
 * Example usage of ContextualHelpPanel component
 * 
 * This is a reference implementation showing how to use the contextual help panel.
 * You can integrate this into any page that needs contextual help.
 */

import { ContextualHelpPanel, HelpPanelTrigger, useHelpPanel } from "@/components/contextual-help-panel"
import { Button } from "@/components/ui/button"

export function HelpPanelExample() {
  const { isOpen, open, close } = useHelpPanel()

  const helpSections = [
    {
      title: "Getting Started",
      content: (
        <div className="space-y-2">
          <p>Welcome to the ERMT Platform! Here are some tips to get you started:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Use the sidebar to navigate between sections</li>
            <li>Click on any item to view details</li>
            <li>Use keyboard shortcuts for faster navigation (press ? to see all shortcuts)</li>
          </ul>
        </div>
      ),
      defaultOpen: true,
    },
    {
      title: "Creating Contracts",
      content: (
        <div className="space-y-2">
          <p>To create a new contract:</p>
          <ol className="list-decimal list-inside space-y-1 ml-2">
            <li>Click the "New Contract" button</li>
            <li>Fill in all required fields</li>
            <li>Upload necessary documents</li>
            <li>Submit for approval</li>
          </ol>
        </div>
      ),
    },
    {
      title: "Tracking Shipments",
      content: (
        <p>
          Shipments are tracked in real-time. You can view the current status, 
          location, and estimated delivery date for each shipment.
        </p>
      ),
    },
    {
      title: "Keyboard Shortcuts",
      content: (
        <div className="space-y-2">
          <p>Use these shortcuts to navigate faster:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li><kbd>?</kbd> - Show keyboard shortcuts</li>
            <li><kbd>Ctrl+K</kbd> - Open command palette</li>
            <li><kbd>G+D</kbd> - Go to Dashboard</li>
            <li><kbd>G+C</kbd> - Go to Contracts</li>
          </ul>
        </div>
      ),
    },
  ]

  return (
    <>
      <HelpPanelTrigger onClick={open} />
      <ContextualHelpPanel
        title="Help & Information"
        sections={helpSections}
        position="right"
        defaultOpen={false}
        collapsible={true}
      />
    </>
  )
}
