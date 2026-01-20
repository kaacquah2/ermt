"use client"

import { cn } from "@/lib/utils"

interface ErrorStateIllustrationProps {
  className?: string
  variant?: "default" | "network" | "server" | "not-found"
}

export function ErrorStateIllustration({ 
  className, 
  variant = "default" 
}: ErrorStateIllustrationProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("w-full h-full max-w-[200px] max-h-[200px]", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="errorGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Background circle */}
      <circle
        cx="100"
        cy="100"
        r="80"
        fill="url(#errorGradient)"
        className="text-red-100 dark:text-red-900/20"
      />
      
      {variant === "default" && (
        <>
          {/* Warning triangle */}
          <path
            d="M 100 50 L 140 150 L 60 150 Z"
            className="fill-red-200 dark:fill-red-900/40 stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
            filter="url(#glow)"
          />
          <path
            d="M 100 90 L 100 120 M 100 130 L 100 135"
            className="stroke-red-600 dark:stroke-red-400"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}
      
      {variant === "network" && (
        <>
          {/* Network/connection error */}
          <circle
            cx="80"
            cy="80"
            r="15"
            className="fill-red-200 dark:fill-red-900/40 stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
          />
          <circle
            cx="120"
            cy="80"
            r="15"
            className="fill-red-200 dark:fill-red-900/40 stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
          />
          <line
            x1="95"
            y1="80"
            x2="105"
            y2="80"
            className="stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
            strokeDasharray="3 3"
          />
          <circle
            cx="100"
            cy="130"
            r="20"
            className="fill-red-200 dark:fill-red-900/40 stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
          />
          <line
            x1="80"
            y1="95"
            x2="90"
            y2="110"
            className="stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
            strokeDasharray="3 3"
          />
          <line
            x1="120"
            y1="95"
            x2="110"
            y2="110"
            className="stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
            strokeDasharray="3 3"
          />
        </>
      )}
      
      {variant === "server" && (
        <>
          {/* Server error */}
          <rect
            x="70"
            y="70"
            width="60"
            height="60"
            rx="2"
            className="fill-red-200 dark:fill-red-900/40 stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
          />
          <line
            x1="80"
            y1="85"
            x2="120"
            y2="85"
            className="stroke-red-600 dark:stroke-red-400"
            strokeWidth="2"
          />
          <line
            x1="80"
            y1="100"
            x2="120"
            y2="100"
            className="stroke-red-600 dark:stroke-red-400"
            strokeWidth="2"
          />
          <line
            x1="80"
            y1="115"
            x2="120"
            y2="115"
            className="stroke-red-600 dark:stroke-red-400"
            strokeWidth="2"
          />
          <circle
            cx="100"
            cy="130"
            r="8"
            className="fill-red-500 dark:fill-red-600"
          />
        </>
      )}
      
      {variant === "not-found" && (
        <>
          {/* 404 style illustration */}
          <text
            x="100"
            y="110"
            textAnchor="middle"
            className="fill-red-400 dark:fill-red-600 text-6xl font-bold"
            fontSize="48"
            fontFamily="system-ui, sans-serif"
          >
            ?
          </text>
          <path
            d="M 70 130 Q 100 140 130 130"
            className="stroke-red-400 dark:stroke-red-600"
            strokeWidth="2"
            fill="none"
          />
        </>
      )}
    </svg>
  )
}
