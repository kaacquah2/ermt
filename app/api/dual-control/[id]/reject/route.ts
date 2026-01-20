import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { rejectDualControlRequest } from '@/lib/dual-control';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';

/**
 * POST /api/dual-control/[id]/reject
 * Reject a dual control request
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  try {
    const body = await request.json();
    const { reason } = body;

    const rejected = await rejectDualControlRequest(
      id,
      context.userId,
      reason
    );

    if (!rejected) {
      return apiError('Failed to reject request. Request may not exist or already processed.', 400);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'DUAL_CONTROL_REJECTED',
      entityType: 'dual_control_request',
      entityId: id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        requestId: id,
        reason,
      },
    });

    return apiSuccess({
      message: 'Dual control request rejected',
      requestId: id,
    });
  } catch (error) {
    console.error('Error rejecting dual control request:', error);
    return apiError('Failed to reject request', 500);
  }
}
