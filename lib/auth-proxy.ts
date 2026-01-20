/**
 * Auth Proxy for Next.js 16
 * 
 * Provides server-side auth utilities that can be used in:
 * - Route handlers (app/api routes)
 * - Server components
 * - Server actions
 * 
 * This follows Next.js 16 best practices by moving auth logic
 * out of middleware and into route-level checks.
 */

import { auth } from './auth';
import { redirect } from 'next/navigation';
import { canAccessRoute, type UserRole } from './rbac';
import type { NextRequest } from 'next/server';

export interface AuthContext {
  userId: string;
  userRole: UserRole;
  userEmail: string;
  userName: string | null;
}

/**
 * Get authenticated user context (for server components and route handlers)
 * Returns null if not authenticated
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const session = await auth();
  
  if (!session?.user?.id || !session?.user?.role) {
    return null;
  }

  return {
    userId: session.user.id,
    userRole: session.user.role as UserRole,
    userEmail: session.user.email || '',
    userName: session.user.name || null,
  };
}

/**
 * Require authentication - throws redirect if not authenticated
 * Use in server components and route handlers
 */
export async function requireAuth(): Promise<AuthContext> {
  const context = await getAuthContext();
  
  if (!context) {
    redirect('/login');
  }

  return context;
}

/**
 * Require specific role - throws redirect if user doesn't have required role
 */
export async function requireRole(requiredRole: UserRole | UserRole[]): Promise<AuthContext> {
  const context = await requireAuth();
  const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
  
  if (!roles.includes(context.userRole)) {
    redirect('/403?logout=1');
  }

  return context;
}

/**
 * Check if user can access a route
 * Returns true if allowed, false otherwise
 */
export async function canAccess(pathname: string): Promise<boolean> {
  const context = await getAuthContext();
  
  if (!context) {
    return false;
  }

  return canAccessRoute(context.userRole, pathname);
}

/**
 * Require route access - throws redirect if user can't access route
 */
export async function requireRouteAccess(pathname: string): Promise<AuthContext> {
  const context = await requireAuth();
  
  if (!canAccessRoute(context.userRole, pathname)) {
    redirect('/403?logout=1');
  }

  return context;
}

/**
 * Get auth context from NextRequest (for route handlers)
 */
export async function getAuthFromRequest(request: NextRequest): Promise<AuthContext | null> {
  // In Next.js 16, we can get auth from the request
  // This works in route handlers
  const session = await auth();
  
  if (!session?.user?.id || !session?.user?.role) {
    return null;
  }

  return {
    userId: session.user.id,
    userRole: session.user.role as UserRole,
    userEmail: session.user.email || '',
    userName: session.user.name || null,
  };
}
