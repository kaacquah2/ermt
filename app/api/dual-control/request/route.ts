import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { createDualControlRequest, requiresDualControl } from '@/lib/dual-control';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * POST /api/dual-control/request
 * Create a dual control request for sensitive action
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { action, approverId, entityId, entityType, metadata } = body;

    if (!action || !approverId || !entityId || !entityType) {
      return apiError('Missing required fields: action, approverId, entityId, entityType', 400);
    }

    // Verify action requires dual control
    if (!requiresDualControl(action)) {
      return apiError('Action does not require dual control', 400);
    }

    // Verify approver is different from initiator
    if (context.userId === approverId) {
      return apiError('Initiator and approver must be different users', 400);
    }

    // Verify approver exists and is active
    const approver = await db
      .select()
      .from(users)
      .where(eq(users.id, approverId))
      .limit(1);

    if (approver.length === 0 || !approver[0].isActive) {
      return apiError('Approver not found or inactive', 404);
    }

    // Create dual control request
    const dualControlRequest = await createDualControlRequest(
      action,
      context.userId,
      approverId,
      entityId,
      entityType,
      metadata
    );

    const requestMetadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'DUAL_CONTROL_INITIATED',
      entityType,
      entityId,
      ipAddress: requestMetadata.ipAddress,
      userAgent: requestMetadata.userAgent,
      metadata: {
        action,
        approverId,
        requestId: dualControlRequest.id,
      },
    });

    return apiSuccess({
      requestId: dualControlRequest.id,
      message: 'Dual control request created. Waiting for approval.',
      approverEmail: approver[0].email,
    });
  } catch (error) {
    console.error('Error creating dual control request:', error);
    return apiError('Failed to create dual control request', 500);
  }
}
