/**
 * Security Escalation System
 * 
 * Handles step-up authentication and dual control (four-eyes principle)
 */

import { db } from './proxy';
import { sessionElevations, sessions } from './db/schema';
import { eq, and, gt } from 'drizzle-orm';

export type SecurityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

// Role-based security levels
const ROLE_SECURITY_LEVELS: Record<string, SecurityLevel> = {
  'Super Admin': 'CRITICAL',
  'System Admin': 'HIGH',
  'Finance Officer': 'HIGH',
  'Finance Manager': 'HIGH',
  'Compliance Officer': 'HIGH',
  'Compliance Manager': 'HIGH',
  'Operations Manager': 'MEDIUM',
  'Operations Officer': 'MEDIUM',
  'HR Manager': 'MEDIUM',
  'HR Officer': 'MEDIUM',
  'Logistics Officer': 'MEDIUM',
  'Warehouse Officer': 'MEDIUM',
  'Auditor (Read-only)': 'HIGH',
  'Producer (Local Supplier)': 'LOW',
  'Foreign Buyer': 'LOW',
};

// Actions requiring step-up authentication
const STEP_UP_ACTIONS: Record<string, SecurityLevel> = {
  'release_payment': 'HIGH',
  'approve_contract_high_value': 'HIGH',
  'change_user_role': 'CRITICAL',
  'export_sensitive_data': 'HIGH',
  'modify_security_settings': 'CRITICAL',
  'approve_permit': 'HIGH',
  'delete_contract': 'HIGH',
  'modify_approval_limits': 'CRITICAL',
};

// Actions requiring dual control
const DUAL_CONTROL_ACTIONS: string[] = [
  'release_payment',
  'approve_contract_high_value',
  'approve_permit',
];

/**
 * Get security level for a role
 */
export function getRoleSecurityLevel(role: string): SecurityLevel {
  return ROLE_SECURITY_LEVELS[role] || 'LOW';
}

/**
 * Check if action requires step-up authentication
 */
export function requiresStepUpAuth(action: string): boolean {
  return action in STEP_UP_ACTIONS;
}

/**
 * Get security level required for an action
 */
export function getActionSecurityLevel(action: string): SecurityLevel | null {
  return STEP_UP_ACTIONS[action] || null;
}

/**
 * Check if action requires dual control
 */
export function requiresDualControl(action: string): boolean {
  return DUAL_CONTROL_ACTIONS.includes(action);
}

/**
 * Check if session has active elevation
 */
export async function hasActiveElevation(sessionToken: string): Promise<boolean> {
  try {
    const dbSession = await db
      .select()
      .from(sessions)
      .where(eq(sessions.sessionToken, sessionToken))
      .limit(1);

    if (dbSession.length === 0) {
      return false;
    }

    const now = new Date();
    const elevation = await db
      .select()
      .from(sessionElevations)
      .where(
        and(
          eq(sessionElevations.sessionId, dbSession[0].id),
          gt(sessionElevations.expiresAt, now)
        )
      )
      .limit(1);

    return elevation.length > 0;
  } catch (error) {
    console.error('Error checking elevation:', error);
    return false;
  }
}

/**
 * Get active elevation for session
 */
export async function getActiveElevation(sessionToken: string) {
  try {
    const dbSession = await db
      .select()
      .from(sessions)
      .where(eq(sessions.sessionToken, sessionToken))
      .limit(1);

    if (dbSession.length === 0) {
      return null;
    }

    const now = new Date();
    const elevation = await db
      .select()
      .from(sessionElevations)
      .where(
        and(
          eq(sessionElevations.sessionId, dbSession[0].id),
          gt(sessionElevations.expiresAt, now)
        )
      )
      .limit(1);

    return elevation.length > 0 ? elevation[0] : null;
  } catch (error) {
    console.error('Error getting elevation:', error);
    return null;
  }
}

/**
 * Require step-up authentication middleware helper
 */
export async function requireStepUpAuth(
  sessionToken: string,
  action: string
): Promise<{ requiresStepUp: boolean; hasElevation: boolean }> {
  if (!requiresStepUpAuth(action)) {
    return { requiresStepUp: false, hasElevation: false };
  }

  const hasElevation = await hasActiveElevation(sessionToken);
  return {
    requiresStepUp: true,
    hasElevation,
  };
}
