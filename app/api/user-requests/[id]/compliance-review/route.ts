import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users, notifications } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { sendEmail } from '@/lib/email';

/**
 * POST /api/user-requests/[id]/compliance-review
 * Compliance officer reviews and approves/rejects user request
 * 
 * SECURITY: Only compliance officers or admins can review
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Check if user is compliance (officer/manager) or admin
  const canReview = 
    context.userRole === 'Compliance Officer' ||
    context.userRole === 'Compliance Manager' ||
    hasPermission(context.userRole, 'manage-users') ||
    context.userRole === 'Super Admin';

  if (!canReview) {
    return apiError('Forbidden: Only compliance officers can review requests', 403);
  }

  const body = await parseJsonBody<{
    approved: boolean;
    comments?: string;
  }>(request);

  if (body?.approved === undefined) {
    return apiError('approved field is required (true/false)', 400);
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

    // Check if compliance review is required
    if (!userRequest.requiresComplianceReview) {
      return apiError('This request does not require compliance review', 400);
    }

    // Check status
    if (userRequest.status !== 'approved_by_manager') {
      return apiError(`Cannot review request with status: ${userRequest.status}`, 400);
    }

    // Update request
    const nextStatus = body.approved ? 'security_cleared' : 'rejected';

    const updateData: any = {
      complianceReviewedBy: context.userId,
      complianceReviewedAt: new Date(),
      complianceComments: body?.comments,
      updatedAt: new Date(),
    };

    if (body.approved) {
      updateData.status = nextStatus as any;
    } else {
      updateData.status = 'rejected' as any;
      updateData.rejectedBy = context.userId;
      updateData.rejectedAt = new Date();
      updateData.rejectionReason = body?.comments || 'Rejected by compliance';
    }

    const result = await db
      .update(userRequests)
      .set(updateData)
      .where(eq(userRequests.id, id))
      .returning();

    const updatedRequest = Array.isArray(result) ? result[0] : (result as any)[0];

    // Get initiator info for notification
    const [initiator] = await db
      .select()
      .from(users)
      .where(eq(users.id, userRequest.initiatedBy))
      .limit(1);

    // Create notification
    if (initiator) {
      await db.insert(notifications).values({
        userId: userRequest.initiatedBy,
        type: body.approved ? 'success' : 'error',
        title: body.approved ? 'Compliance Review Passed' : 'Compliance Review Failed',
        message: `User request for ${userRequest.fullName} has been ${body.approved ? 'cleared by compliance' : 'rejected by compliance'}.${body.approved ? ' Ready for IT provisioning.' : ''}`,
        link: `/admin/user-requests/${id}`,
        entityType: 'user_request',
        entityId: id,
      });
    }

    // Send email to initiator
    if (initiator?.email) {
      await sendEmail({
        to: initiator.email,
        subject: `Compliance Review ${body.approved ? 'Passed' : 'Failed'} - ${userRequest.requestNumber}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Compliance Review ${body.approved ? 'Passed' : 'Failed'}</h2>
            <p>The user request <strong>${userRequest.requestNumber}</strong> for <strong>${userRequest.fullName}</strong> has been ${body.approved ? 'cleared by compliance' : 'rejected by compliance'}.</p>
            ${body?.comments ? `<p><strong>Comments:</strong> ${body.comments}</p>` : ''}
            ${body.approved ? '<p><strong>Next Step:</strong> Ready for IT provisioning.</p>' : ''}
            <p><a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin/user-requests/${id}">View Request</a></p>
          </div>
        `,
      });
    }

    // Create audit log
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: body.approved ? 'compliance_approve' : 'compliance_reject',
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
    console.error('Error reviewing user request:', error);
    return apiError('Failed to review user request', 500);
  }
}
