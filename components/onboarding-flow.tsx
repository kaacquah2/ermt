"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import {
  LayoutDashboard,
  FileText,
  Package,
  DollarSign,
  Users,
  Settings,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface OnboardingStep {
  id: string
  title: string
  description: string
  icon: React.ReactNode
  target?: string // CSS selector for element to highlight
  position?: "top" | "bottom" | "left" | "right"
}

const defaultSteps: OnboardingStep[] = [
  {
    id: "welcome",
    title: "Welcome to ERMT Platform",
    description:
      "Let's take a quick tour to help you get started. This will only take a few minutes.",
    icon: <CheckCircle2 className="h-8 w-8" />,
  },
  {
    id: "dashboard",
    title: "Dashboard Overview",
    description:
      "Your dashboard shows key metrics, recent contracts, and shipments at a glance. Use quick actions to create new items quickly.",
    icon: <LayoutDashboard className="h-8 w-8" />,
    target: '[data-onboarding="dashboard"]',
    position: "bottom",
  },
  {
    id: "contracts",
    title: "Manage Contracts",
    description:
      "Create and manage export contracts. Track status, approvals, and documents all in one place.",
    icon: <FileText className="h-8 w-8" />,
    target: '[data-onboarding="contracts"]',
    position: "right",
  },
  {
    id: "shipments",
    title: "Track Shipments",
    description:
      "Monitor your shipments in real-time. View status, tracking information, and logistics details.",
    icon: <Package className="h-8 w-8" />,
    target: '[data-onboarding="shipments"]',
    position: "right",
  },
  {
    id: "finance",
    title: "Financial Management",
    description:
      "Manage invoices, payments, and financial summaries. Keep track of revenue and outstanding amounts.",
    icon: <DollarSign className="h-8 w-8" />,
    target: '[data-onboarding="finance"]',
    position: "right",
  },
  {
    id: "entities",
    title: "Buyers & Producers",
    description:
      "Manage your network of buyers and producers. View profiles, KYC status, and relationship history.",
    icon: <Users className="h-8 w-8" />,
    target: '[data-onboarding="entities"]',
    position: "right",
  },
  {
    id: "settings",
    title: "Settings & Profile",
    description:
      "Customize your profile, security settings, and preferences. Access help and support resources.",
    icon: <Settings className="h-8 w-8" />,
    target: '[data-onboarding="settings"]',
    position: "top",
  },
  {
    id: "complete",
    title: "You're All Set!",
    description:
      "You're ready to start using the platform. You can always access help by clicking the help icon or pressing '?' for keyboard shortcuts.",
    icon: <CheckCircle2 className="h-8 w-8" />,
  },
]

interface OnboardingFlowProps {
  steps?: OnboardingStep[]
  storageKey?: string
  onComplete?: () => void
}

export function OnboardingFlow({
  steps = defaultSteps,
  storageKey = "onboarding-completed",
  onComplete,
}: OnboardingFlowProps) {
  const { data: session } = useSession()
  const [currentStep, setCurrentStep] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [overlayPosition, setOverlayPosition] = useState<{
    top: number
    left: number
    width: number
    height: number
  } | null>(null)

  useEffect(() => {
    // Check if user has completed onboarding
    if (session?.user) {
      const completed = localStorage.getItem(`${storageKey}-${session.user.id}`)
      if (!completed) {
        // Check if user is new (created in last 7 days or first login)
        setIsOpen(true)
      }
    }
  }, [session, storageKey])

  useEffect(() => {
    if (isOpen && currentStep < steps.length) {
      const step = steps[currentStep]
      if (step.target) {
        updateOverlayPosition(step.target)
      } else {
        setOverlayPosition(null)
      }
    }
  }, [isOpen, currentStep, steps])

  const updateOverlayPosition = (selector: string) => {
    const element = document.querySelector(selector)
    if (element) {
      const rect = element.getBoundingClientRect()
      setOverlayPosition({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
      })
    } else {
      setOverlayPosition(null)
    }
  }

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      handleComplete()
    }
  }

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    handleComplete()
  }

  const handleComplete = () => {
    if (session?.user) {
      localStorage.setItem(`${storageKey}-${session.user.id}`, "true")
    }
    setIsOpen(false)
    setOverlayPosition(null)
    onComplete?.()
  }

  if (!isOpen) return null

  const step = steps[currentStep]
  const progress = ((currentStep + 1) / steps.length) * 100

  return (
    <>
      {/* Overlay with spotlight effect */}
      {overlayPosition && (
        <div
          className="fixed inset-0 z-[9998] pointer-events-none"
          style={{
            background: `radial-gradient(
              ellipse ${overlayPosition.width + 40}px ${overlayPosition.height + 40}px at ${overlayPosition.left + overlayPosition.width / 2}px ${overlayPosition.top + overlayPosition.height / 2}px,
              transparent 0%,
              rgba(0, 0, 0, 0.7) 40%
            )`,
          }}
        />
      )}

      {/* Onboarding Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className="sm:max-w-md z-[9999]"
          style={
            overlayPosition
              ? {
                  position: "fixed",
                  top: `${overlayPosition.top + overlayPosition.height + 20}px`,
                  left: `${overlayPosition.left}px`,
                  transform: "none",
                }
              : undefined
          }
        >
          <DialogHeader>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  {step.icon}
                </div>
                <div>
                  <DialogTitle>{step.title}</DialogTitle>
                  <div className="text-xs text-muted-foreground mt-1">
                    Step {currentStep + 1} of {steps.length}
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSkip}
                className="h-9 w-9 touch-manipulation"
                aria-label="Skip onboarding"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Progress value={progress} className="mb-4" />
            <DialogDescription className="text-base">
              {step.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-between sm:justify-between gap-2">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 0}
              className="min-h-[44px] min-w-[44px] touch-manipulation"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>
            <div className="flex gap-2">
              {currentStep < steps.length - 1 && (
                <Button
                  variant="ghost"
                  onClick={handleSkip}
                  className="min-h-[44px] touch-manipulation"
                >
                  Skip
                </Button>
              )}
              <Button
                onClick={handleNext}
                className="min-h-[44px] touch-manipulation"
              >
                {currentStep === steps.length - 1 ? (
                  "Get Started"
                ) : (
                  <>
                    Next
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
