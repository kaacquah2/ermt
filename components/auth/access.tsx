"use client"

import type React from "react"

import { usePermissions } from "@/hooks/use-permissions"
import type { Permission } from "@/lib/rbac"

type Props =
  | {
      permission: Permission
      anyOf?: never
      children: React.ReactNode
      fallback?: React.ReactNode
    }
  | {
      permission?: never
      anyOf: Permission[]
      children: React.ReactNode
      fallback?: React.ReactNode
    }

/**
 * Component-level access control.
 *
 * - If unauthorized, returns `fallback` or `null` (removes content from the DOM).
 * - Use this for buttons/forms/tables, never "disabled only".
 */
export function Access(props: Props) {
  const { has } = usePermissions()

  const allowed =
    "permission" in props && props.permission
      ? has(props.permission)
      : "anyOf" in props
        ? props.anyOf.some((p) => has(p))
        : false

  if (!allowed) return props.fallback ?? null
  return <>{props.children}</>
}

