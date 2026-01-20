"use client"

import { cn } from "@/lib/utils"

interface EmptyStateIllustrationProps {
  className?: string
  variant?: "default" | "documents" | "contracts" | "shipments" | "invoices" | "users"
}

export function EmptyStateIllustration({ 
  className, 
  variant = "default" 
}: EmptyStateIllustrationProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("w-full h-full max-w-[200px] max-h-[200px]", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="emptyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      
      {/* Background circle */}
      <circle
        cx="100"
        cy="100"
        r="80"
        fill="url(#emptyGradient)"
        className="text-slate-200 dark:text-slate-800"
      />
      
      {/* Main illustration based on variant */}
      {variant === "default" && (
        <>
          {/* Box/container illustration */}
          <rect
            x="60"
            y="70"
            width="80"
            height="60"
            rx="4"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
            fill="none"
          />
          <line
            x1="70"
            y1="85"
            x2="130"
            y2="85"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <line
            x1="70"
            y1="100"
            x2="120"
            y2="100"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <line
            x1="70"
            y1="115"
            x2="110"
            y2="115"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        </>
      )}
      
      {variant === "documents" && (
        <>
          {/* Document stack */}
          <rect
            x="70"
            y="75"
            width="60"
            height="80"
            rx="2"
            className="fill-slate-200 dark:fill-slate-700"
          />
          <rect
            x="75"
            y="80"
            width="60"
            height="80"
            rx="2"
            className="fill-slate-100 dark:fill-slate-800"
          />
          <rect
            x="80"
            y="85"
            width="60"
            height="80"
            rx="2"
            className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1.5"
          />
          <line
            x1="90"
            y1="100"
            x2="130"
            y2="100"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="90"
            y1="115"
            x2="125"
            y2="115"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
        </>
      )}
      
      {variant === "contracts" && (
        <>
          {/* Contract document with signature line */}
          <rect
            x="65"
            y="70"
            width="70"
            height="90"
            rx="2"
            className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <line
            x1="75"
            y1="90"
            x2="130"
            y2="90"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="75"
            y1="105"
            x2="130"
            y2="105"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="75"
            y1="120"
            x2="125"
            y2="120"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="75"
            y1="140"
            x2="135"
            y2="140"
            className="stroke-slate-400 dark:stroke-slate-500"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <circle
            cx="100"
            cy="145"
            r="8"
            className="fill-slate-300 dark:fill-slate-600"
          />
        </>
      )}
      
      {variant === "shipments" && (
        <>
          {/* Shipping box */}
          <rect
            x="70"
            y="80"
            width="60"
            height="50"
            rx="2"
            className="fill-slate-100 dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <polygon
            points="70,80 100,60 130,80"
            className="fill-slate-200 dark:fill-slate-700 stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <line
            x1="100"
            y1="60"
            x2="100"
            y2="130"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <line
            x1="70"
            y1="80"
            x2="130"
            y2="80"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
        </>
      )}
      
      {variant === "invoices" && (
        <>
          {/* Invoice document */}
          <rect
            x="65"
            y="70"
            width="70"
            height="90"
            rx="2"
            className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="2"
          />
          <rect
            x="75"
            y="80"
            width="50"
            height="20"
            rx="1"
            className="fill-slate-200 dark:fill-slate-700"
          />
          <line
            x1="75"
            y1="110"
            x2="130"
            y2="110"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="75"
            y1="125"
            x2="130"
            y2="125"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <line
            x1="75"
            y1="140"
            x2="120"
            y2="140"
            className="stroke-slate-300 dark:stroke-slate-600"
            strokeWidth="1"
          />
          <rect
            x="100"
            y="145"
            width="30"
            height="8"
            rx="1"
            className="fill-slate-300 dark:fill-slate-600"
          />
        </>
      )}
      
      {variant === "users" && (
        <>
          {/* User profile illustration */}
          <circle
            cx="100"
            cy="90"
            r="25"
            className="fill-slate-200 dark:fill-slate-700"
          />
          <path
            d="M 60 140 Q 60 120 100 120 Q 140 120 140 140"
            className="fill-slate-200 dark:fill-slate-700"
          />
        </>
      )}
    </svg>
  )
}
