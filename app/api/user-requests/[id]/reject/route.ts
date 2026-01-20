import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users, notifications } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { sendEmail } from '@/lib/email';

/**
 * POST /api/user-requests/[id]/reject
 * Reject a user request (can be done by manager, compliance, or admin)
 * 
 * SECURITY: Manager, compliance officer, or admin can reject
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const body = await parseJsonBody<{
    reason: string;
  }>(request);

  if (!body?.reason) {
    return apiError('Rejection reason is required', 400);
  }

  const { id } = await params;

  try {
    // Get the request
    const [userRequest] = await db
      .select()
      .from(userRequests)
      .where(eq(userRequests.id, id))
      .limit(1);

    if (!userRequest) {
      return apiError('User request not found', 404);
    }

    // Check if user can reject
    const canReject = 
      userRequest.managerId === context.userId ||
      userRequest.complianceReviewedBy === context.userId ||
      hasPermission(context.userRole, 'manage-users') ||
      context.userRole === 'Super Admin' ||
      context.userRole === 'Compliance Officer' ||
      context.userRole === 'Compliance Manager';

    if (!canReject) {
      return apiError('Forbidden: You are not authorized to reject this request', 403);
    }

    // Check status - can't reject if already provisioned or active
    if (userRequest.status === 'provisioned' || userRequest.status === 'active') {
      return apiError('Cannot reject request that has already been provisioned', 400);
    }

    // Update request
    const result = await db
      .update(userRequests)
      .set({
        status: 'rejected' as any,
        rejectedBy: context.userId,
        rejectedAt: new Date(),
        rejectionReason: body.reason,
        updatedAt: new Date(),
      })
      .where(eq(userRequests.id, id))
      .returning();

    const updatedRequest = Array.isArray(result) ? result[0] : (result as any)[0];

    // Get initiator info for notification
    const [initiator] = await db
      .select()
      .from(users)
      .where(eq(users.id, userRequest.initiatedBy))
      .limit(1);

    // Create notification for initiator
    if (initiator) {
      await db.insert(notifications).values({
        userId: userRequest.initiatedBy,
        type: 'error',
        title: 'User Request Rejected',
        message: `User request for ${userRequest.fullName} has been rejected. Reason: ${body.reason}`,
        link: `/admin/user-requests/${id}`,
        entityType: 'user_request',
        entityId: id,
      });
    }

    // Send email to initiator
    if (initiator?.email) {
      await sendEmail({
        to: initiator.email,
        subject: `User Request Rejected - ${userRequest.requestNumber}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>User Request Rejected</h2>
            <p>The user request <strong>${userRequest.requestNumber}</strong> for <strong>${userRequest.fullName}</strong> has been rejected.</p>
            <p><strong>Reason:</strong> ${body.reason}</p>
            <p><a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin/user-requests/${id}">View Request</a></p>
          </div>
        `,
      });
    }

    // Create audit log
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'reject',
      entityType: 'user_request',
      entityId: id,
      metadata: {
        requestNumber: userRequest.requestNumber,
        previousStatus: userRequest.status,
        reason: body.reason,
      },
      ...metadata,
    });

    return apiSuccess(updatedRequest);
  } catch (error) {
    console.error('Error rejecting user request:', error);
    return apiError('Failed to reject user request', 500);
  }
}
