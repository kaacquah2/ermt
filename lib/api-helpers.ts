/**
 * API helper utilities for request handling, validation, and responses
 * 
 * Updated for Next.js 16 - uses auth-proxy pattern
 */

import { getAuthFromRequest, requireAuth as requireAuthProxy, type AuthContext } from './auth-proxy';
import { canAccessRoute, type UserRole } from './rbac';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export interface ApiContext {
  userId: string;
  userRole: UserRole;
  userEmail: string;
  userName: string | null;
}

/**
 * Get authenticated user context from request (Next.js 16 pattern)
 */
export async function getApiContext(request: NextRequest): Promise<ApiContext | null> {
  const context = await getAuthFromRequest(request);
  
  if (!context) {
    return null;
  }

  return {
    userId: context.userId,
    userRole: context.userRole,
    userEmail: context.userEmail,
    userName: context.userName,
  };
}

/**
 * Require authentication - returns error response if not authenticated
 * Use in API route handlers (Next.js 16 pattern)
 */
export async function requireAuth(request: NextRequest): Promise<ApiContext | NextResponse> {
  const context = await getApiContext(request);
  
  if (!context) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  return context;
}

/**
 * Check if user has permission for a route (Next.js 16 pattern)
 */
export async function requireRouteAccess(
  request: NextRequest,
  path: string
): Promise<ApiContext | NextResponse> {
  const context = await requireAuth(request);
  
  if (context instanceof NextResponse) {
    return context;
  }

  if (!canAccessRoute(context.userRole, path)) {
    return NextResponse.json(
      { error: 'Forbidden - Insufficient permissions' },
      { status: 403 }
    );
  }

  return context;
}

/**
 * Standard API error response
 */
export function apiError(message: string, status: number = 400) {
  return NextResponse.json(
    { error: message },
    { status }
  );
}

/**
 * Standard API success response
 */
export function apiSuccess<T>(data: T, status: number = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Parse JSON body from request (Next.js 16 pattern)
 */
export async function parseJsonBody<T>(request: NextRequest): Promise<T | null> {
  try {
    return await request.json();
  } catch (error) {
    return null;
  }
}
