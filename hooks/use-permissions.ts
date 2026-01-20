"use client"

import { useSession } from "next-auth/react"
import { canAccessRoute, hasPermission, parseUserRole, type Permission, type UserRole } from "@/lib/rbac"

/**
 * Hook to check user permissions in client components
 */
export function usePermissions() {
  const { data: session, status } = useSession()
  const userRole: UserRole | null =
    status === "authenticated" ? parseUserRole(session?.user?.role) : null

  /**
   * Check if user has a specific permission
   */
  const has = (permission: Permission): boolean => {
    if (!userRole) return false
    return hasPermission(userRole, permission)
  }

  /**
   * Check if user can access a route
   */
  const canAccess = (path: string): boolean => {
    if (!userRole) return false
    return canAccessRoute(userRole, path)
  }

  /**
   * Get user role
   */
  const role = (): UserRole | null => {
    return userRole
  }

  /**
   * Check if user is a specific role
   */
  const isRole = (checkRole: UserRole | UserRole[]): boolean => {
    if (!userRole) return false
    const roles = Array.isArray(checkRole) ? checkRole : [checkRole]
    return roles.includes(userRole)
  }

  return {
    has,
    canAccess,
    role,
    isRole,
    userRole,
    status,
    isAuthenticated: status === "authenticated",
  }
}
