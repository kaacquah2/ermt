import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users, notifications } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { sendEmail } from '@/lib/email';

/**
 * POST /api/user-requests/[id]/approve
 * Department Head approves a user request
 * 
 * SECURITY: Only the assigned manager or admins can approve
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const body = await parseJsonBody<{
    comments?: string;
  }>(request);

  try {
    const { id } = await params;

    // Get the request
    const [userRequest] = await db
      .select()
      .from(userRequests)
      .where(eq(userRequests.id, id))
      .limit(1);

    if (!userRequest) {
      return apiError('User request not found', 404);
    }

    // Check if user can approve
    const canApprove = 
      userRequest.managerId === context.userId ||
      hasPermission(context.userRole, 'manage-users') ||
      context.userRole === 'Super Admin';

    if (!canApprove) {
      return apiError('Forbidden: You are not authorized to approve this request', 403);
    }

    // Check status
    if (userRequest.status !== 'pending_approval') {
      return apiError(`Cannot approve request with status: ${userRequest.status}`, 400);
    }

    // Update request
    const nextStatus = userRequest.requiresComplianceReview 
      ? 'approved_by_manager' 
      : 'security_cleared'; // Skip compliance if not required

    const result = await db
      .update(userRequests)
      .set({
        status: nextStatus as any,
        managerId: userRequest.managerId || context.userId, // Set manager if not set
        managerApprovedAt: new Date(),
        managerComments: body?.comments,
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
        type: 'success',
        title: 'User Request Approved',
        message: `User request for ${userRequest.fullName} has been approved by manager.${userRequest.requiresComplianceReview ? ' Awaiting compliance review.' : ' Ready for IT provisioning.'}`,
        link: `/admin/user-requests/${id}`,
        entityType: 'user_request',
        entityId: id,
      });
    }

    // Send email to initiator
    if (initiator?.email) {
      await sendEmail({
        to: initiator.email,
        subject: `User Request Approved - ${userRequest.requestNumber}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>User Request Approved</h2>
            <p>The user request <strong>${userRequest.requestNumber}</strong> for <strong>${userRequest.fullName}</strong> has been approved by the department manager.</p>
            ${body?.comments ? `<p><strong>Comments:</strong> ${body.comments}</p>` : ''}
            ${userRequest.requiresComplianceReview ? '<p><strong>Next Step:</strong> Awaiting compliance review.</p>' : '<p><strong>Next Step:</strong> Ready for IT provisioning.</p>'}
            <p><a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin/user-requests/${id}">View Request</a></p>
          </div>
        `,
      });
    }

    // Create audit log
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'approve',
      entityType: 'user_request',
      entityId: id,
      metadata: {
        requestNumber: userRequest.requestNumber,
        previousStatus: userRequest.status,
        newStatus: nextStatus,
        comments: body?.comments,
      },
      ...metadata,
    });

    return apiSuccess(updatedRequest);
  } catch (error) {
    console.error('Error approving user request:', error);
    return apiError('Failed to approve user request', 500);
  }
}
