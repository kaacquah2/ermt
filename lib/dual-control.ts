/**
 * Dual Control (Four-Eyes Principle) System
 * 
 * Enforces that sensitive actions require approval from a different user
 */

import { db } from './proxy';
import { dualControlRequests } from './db/schema';
import { and, desc, eq, gt } from 'drizzle-orm';

export type DualControlAction = 
  | 'release_payment'
  | 'approve_contract_high_value'
  | 'approve_permit'
  | 'modify_approval_limits'
  | 'export_sensitive_data';

export interface DualControlRequest {
  id: string;
  action: DualControlAction;
  initiatorId: string;
  approverId: string;
  entityId: string;
  entityType: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  metadata?: Record<string, any>;
  createdAt: Date;
  approvedAt?: Date;
  rejectedAt?: Date;
  expiresAt: Date;
}

/**
 * Create a dual control request
 */
export async function createDualControlRequest(
  action: DualControlAction,
  initiatorId: string,
  approverId: string,
  entityId: string,
  entityType: string,
  metadata?: Record<string, any>
): Promise<DualControlRequest> {
  // Verify initiator and approver are different
  if (initiatorId === approverId) {
    throw new Error('Initiator and approver must be different users');
  }

  const now = new Date();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  // Prevent duplicate pending requests for same action/entity/initiator
  const existing = await db
    .select()
    .from(dualControlRequests)
    .where(
      and(
        eq(dualControlRequests.action, action as any),
        eq(dualControlRequests.entityId, entityId),
        eq(dualControlRequests.entityType, entityType),
        eq(dualControlRequests.initiatorId, initiatorId),
        eq(dualControlRequests.status, 'pending' as any),
        gt(dualControlRequests.expiresAt, now)
      )
    )
    .orderBy(desc(dualControlRequests.createdAt))
    .limit(1);

  if (existing.length > 0) {
    return existing[0] as any;
  }

  const [created] = await db
    .insert(dualControlRequests)
    .values({
      action: action as any,
      initiatorId,
      approverId,
      entityId,
      entityType,
      status: 'pending' as any,
      metadata: (metadata as any) ?? undefined,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create dual control request');
  }

  return created as any;
}

/**
 * Approve a dual control request
 */
export async function approveDualControlRequest(
  requestId: string,
  approverId: string
): Promise<boolean> {
  const now = new Date();

  // Only the designated approver can approve, and it must be pending + not expired
  const [updated] = await db
    .update(dualControlRequests)
    .set({
      status: 'approved' as any,
      approvedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(dualControlRequests.id, requestId),
        eq(dualControlRequests.approverId, approverId),
        eq(dualControlRequests.status, 'pending' as any),
        gt(dualControlRequests.expiresAt, now)
      )
    )
    .returning();

  return !!updated;
}

/**
 * Reject a dual control request
 */
export async function rejectDualControlRequest(
  requestId: string,
  approverId: string,
  reason?: string
): Promise<boolean> {
  const now = new Date();

  const [existing] = await db
    .select()
    .from(dualControlRequests)
    .where(eq(dualControlRequests.id, requestId))
    .limit(1);

  if (!existing) return false;

  const metadata = ((existing.metadata as any) || {}) as Record<string, any>;
  const nextMeta = reason ? { ...metadata, rejectionReason: reason } : metadata;

  const [updated] = await db
    .update(dualControlRequests)
    .set({
      status: 'rejected' as any,
      rejectedAt: now,
      metadata: nextMeta as any,
      updatedAt: now,
    })
    .where(
      and(
        eq(dualControlRequests.id, requestId),
        eq(dualControlRequests.approverId, approverId),
        eq(dualControlRequests.status, 'pending' as any)
      )
    )
    .returning();

  return !!updated;
}

/**
 * Get pending request for an action
 */
export function getPendingRequest(
  action: DualControlAction,
  entityId: string,
  initiatorId: string
): DualControlRequest | null {
  // Kept for backwards compatibility; use the async DB-backed version instead.
  return null;
}

/**
 * Check if action requires dual control
 */
export function requiresDualControl(action: string): boolean {
  const dualControlActions: string[] = [
    'release_payment',
    'approve_contract_high_value',
    'approve_permit',
  ];
  return dualControlActions.includes(action);
}

/**
 * Get all pending requests for an approver
 */
export async function getPendingRequestsForApprover(approverId: string): Promise<DualControlRequest[]> {
  const now = new Date();
  const rows = await db
    .select()
    .from(dualControlRequests)
    .where(
      and(
        eq(dualControlRequests.approverId, approverId),
        eq(dualControlRequests.status, 'pending' as any),
        gt(dualControlRequests.expiresAt, now)
      )
    )
    .orderBy(desc(dualControlRequests.createdAt));

  return rows as any;
}
