/**
 * Audit logging utility
 * Logs all critical actions for compliance and security
 */

import { db } from './proxy';
import { auditLogs } from './db/schema';
import type { NewAuditLog } from './db/schema';

export interface AuditLogData {
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, { old: any; new: any }>;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

/**
 * Create an audit log entry
 */
export async function createAuditLog(data: AuditLogData): Promise<void> {
  try {
    const auditEntry: NewAuditLog = {
      userId: data.userId,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      changes: data.changes ? (data.changes as any) : null,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      metadata: data.metadata ? (data.metadata as any) : null,
    };

    await db.insert(auditLogs).values(auditEntry);
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // Don't throw - audit logging should not break the main flow
  }
}

/**
 * Get request metadata for audit logging
 */
export function getRequestMetadata(request: Request): {
  ipAddress?: string;
  userAgent?: string;
} {
  const headers = request.headers;
  return {
    ipAddress: headers.get('x-forwarded-for') || headers.get('x-real-ip') || undefined,
    userAgent: headers.get('user-agent') || undefined,
  };
}

/**
 * Track entity changes for audit log
 */
export function trackChanges<T extends Record<string, any>>(
  oldData: T,
  newData: Partial<T>
): Record<string, { old: any; new: any }> {
  const changes: Record<string, { old: any; new: any }> = {};

  for (const key in newData) {
    if (oldData[key] !== newData[key]) {
      changes[key] = {
        old: oldData[key],
        new: newData[key],
      };
    }
  }

  return changes;
}
