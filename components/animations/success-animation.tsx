"use client"

import { useEffect, useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface SuccessAnimationProps {
  message?: string
  onComplete?: () => void
  className?: string
  size?: "sm" | "md" | "lg"
}

export function SuccessAnimation({
  message,
  onComplete,
  className,
  size = "md",
}: SuccessAnimationProps) {
  const [isVisible, setIsVisible] = useState(false)
  const [showMessage, setShowMessage] = useState(false)

  useEffect(() => {
    // Trigger animation
    setIsVisible(true)
    const timer1 = setTimeout(() => setShowMessage(true), 200)
    const timer2 = setTimeout(() => {
      if (onComplete) {
        onComplete()
      }
    }, 2000)

    return () => {
      clearTimeout(timer1)
      clearTimeout(timer2)
    }
  }, [onComplete])

  const sizeClasses = {
    sm: "h-8 w-8",
    md: "h-16 w-16",
    lg: "h-24 w-24",
  }

  const iconSizes = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        className
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center",
          sizeClasses[size]
        )}
      >
        {/* Animated circle background */}
        <div
          className={cn(
            "absolute rounded-full bg-green-100 dark:bg-green-900/30",
            sizeClasses[size],
            isVisible && "animate-ping"
          )}
          style={{ animationDuration: "1s" }}
        />
        
        {/* Checkmark icon */}
        <div
          className={cn(
            "relative rounded-full bg-green-500 dark:bg-green-600 flex items-center justify-center",
            sizeClasses[size],
            "transition-all duration-300",
            isVisible
              ? "scale-100 opacity-100"
              : "scale-0 opacity-0"
          )}
        >
          <CheckCircle2
            className={cn(
              "text-white",
              iconSizes[size],
              "transition-all duration-500 delay-100",
              isVisible
                ? "scale-100 rotate-0 opacity-100"
                : "scale-0 rotate-180 opacity-0"
            )}
            strokeWidth={2.5}
          />
        </div>
      </div>

      {message && (
        <p
          className={cn(
            "text-sm font-medium text-green-700 dark:text-green-400 text-center transition-all duration-300",
            showMessage
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-2"
          )}
        >
          {message}
        </p>
      )}
    </div>
  )
}

// Hook for showing success animation in toasts or modals
export function useSuccessAnimation() {
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState<string>()

  const trigger = (msg?: string) => {
    setMessage(msg)
    setShow(true)
    setTimeout(() => setShow(false), 2000)
  }

  return { show, message, trigger }
}
