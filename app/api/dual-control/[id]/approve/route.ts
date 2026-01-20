import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { approveDualControlRequest } from '@/lib/dual-control';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { db } from '@/lib/proxy';
import { documents, dualControlRequests, payments } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * POST /api/dual-control/[id]/approve
 * Approve a dual control request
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
    const { otp } = body; // Optional: require OTP for approval

    // Verify OTP if provided (step-up auth for approval)
    if (otp) {
      const { verifyOTP } = await import('@/lib/otp-manager');
      const isValid = await verifyOTP(
        context.userId,
        otp,
        'action_approval',
        id
      );

      if (!isValid) {
        return apiError('Invalid OTP code', 400);
      }
    }

    // Approve request
    const approved = await approveDualControlRequest(id, context.userId);

    if (!approved) {
      return apiError('Failed to approve request. Request may not exist, be expired, or already processed.', 400);
    }

    // Execute the underlying action (system-enforced)
    const [requestRow] = await db
      .select()
      .from(dualControlRequests)
      .where(eq(dualControlRequests.id, id))
      .limit(1);

    if (requestRow?.action === 'release_payment') {
      const meta = (requestRow.metadata as Record<string, any> | null) || {};
      const paymentId = meta.paymentId || requestRow.entityId;
      const milestone = meta.milestone;
      const releaseReference = meta.releaseReference;
      const notes = meta.notes;
      const releaseAmountOverride = meta.releaseAmount;

      if (!paymentId || !milestone || !releaseReference) {
        return apiError('Dual control request metadata is missing payment release details', 400);
      }

      const [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.id, paymentId))
        .limit(1);

      if (!payment) {
        return apiError('Payment not found for this release request', 404);
      }

      const currentMetadata = (payment.metadata as Record<string, any>) || {};
      const milestones = Array.isArray(currentMetadata.milestones) ? currentMetadata.milestones : [];

      // Idempotency: if the reference already exists, do nothing
      const alreadyReleased = milestones.some((m: any) => m?.reference === releaseReference);
      if (!alreadyReleased) {
        const totalReleased = milestones.reduce((sum: number, m: any) => sum + (Number(m?.amount) || 0), 0);
        const remainingAmount = Number(payment.amount || 0) - totalReleased;
        const releaseAmount = Number(releaseAmountOverride ?? remainingAmount);

        if (releaseAmount > remainingAmount) {
          return apiError(`Release amount (${releaseAmount}) exceeds remaining amount (${remainingAmount})`, 400);
        }

        const newMilestone = {
          milestone,
          amount: releaseAmount,
          reference: releaseReference,
          releasedBy: context.userId,
          releasedAt: new Date().toISOString(),
          notes,
        };

        const updatedMilestones = [...milestones, newMilestone];
        const nextTotalReleased = totalReleased + releaseAmount;
        const newStatus = releaseAmount >= remainingAmount ? 'completed' : 'processing';

        await db
          .update(payments)
          .set({
            status: newStatus as any,
            notes: notes || payment.notes || undefined,
            processedBy: context.userId,
            updatedAt: new Date(),
            metadata: sql`COALESCE(${payments.metadata}, '{}'::jsonb) || ${JSON.stringify({
              ...currentMetadata,
              milestones: updatedMilestones,
              totalReleased: nextTotalReleased,
              lastRelease: newMilestone,
              approvedByDualControlRequestId: id,
            })}::jsonb`,
          })
          .where(eq(payments.id, paymentId));
      }
    }

    if (requestRow?.action === 'approve_permit') {
      const meta = (requestRow.metadata as Record<string, any> | null) || {};
      const permitId = meta.permitId || requestRow.entityId;
      const permitNumber = meta.permitNumber;
      const comments = meta.comments;

      if (!permitId) {
        return apiError('Dual control request metadata is missing permitId', 400);
      }

      const [existingDoc] = await db
        .select()
        .from(documents)
        .where(eq(documents.id, permitId))
        .limit(1);

      if (!existingDoc) {
        return apiError('Permit document not found', 404);
      }

      await db
        .update(documents)
        .set({
          status: 'verified',
          number: permitNumber || existingDoc.number || undefined,
          verifiedBy: context.userId,
          verifiedAt: new Date(),
          updatedAt: new Date(),
          metadata: {
            ...((existingDoc.metadata as any) || {}),
            verificationComments: comments,
            approvedByDualControlRequestId: id,
            dualControlInitiatorId: requestRow.initiatorId,
            dualControlApprovedAt: new Date().toISOString(),
          },
        })
        .where(eq(documents.id, permitId));
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'DUAL_CONTROL_APPROVED',
      entityType: 'dual_control_request',
      entityId: id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        requestId: id,
      },
    });

    return apiSuccess({
      message: 'Dual control request approved successfully',
      requestId: id,
    });
  } catch (error) {
    console.error('Error approving dual control request:', error);
    return apiError('Failed to approve request', 500);
  }
}
