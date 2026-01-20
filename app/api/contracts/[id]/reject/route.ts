import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, contractApprovals, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { sendContractApprovalEmail } from '@/lib/email';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'approve-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{ department?: string; comments?: string }>(request);

  try {
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, id))
      .limit(1);

    if (!contract) {
      return apiError('Contract not found', 404);
    }

    // If department is specified, reject that specific department approval
    if (body?.department) {
      const [approval] = await db
        .select()
        .from(contractApprovals)
        .where(
          and(
            eq(contractApprovals.contractId, id),
            eq(contractApprovals.department, body.department)
          )
        )
        .limit(1);

      if (approval) {
        await db
          .update(contractApprovals)
          .set({
            status: 'rejected',
            comments: body.comments || approval.comments,
            updatedAt: new Date(),
          })
          .where(eq(contractApprovals.id, approval.id));
      }
    } else {
      // Reject all pending approvals
      await db
        .update(contractApprovals)
        .set({
          status: 'rejected',
          comments: body?.comments,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(contractApprovals.contractId, id),
            eq(contractApprovals.status, 'pending')
          )
        );
    }

    // Update contract status
    await db
      .update(contracts)
      .set({
        status: 'cancelled',
        updatedAt: new Date(),
      })
      .where(eq(contracts.id, id));

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'reject',
      entityType: 'contract',
      entityId: id,
      metadata: {
        ...metadata,
        department: body?.department,
        comments: body?.comments,
      },
    });

    // Send email notification to contract creator
    try {
      const [contractCreator] = await db
        .select()
        .from(users)
        .where(eq(users.id, contract.createdBy))
        .limit(1);

      if (contractCreator?.email) {
        await sendContractApprovalEmail(
          contract.contractNumber,
          contractCreator.email,
          'rejected',
          body?.comments
        );
      }
    } catch (error) {
      // Don't fail the request if email fails
      console.error('Error sending rejection email:', error);
    }

    return apiSuccess({ message: 'Contract rejected successfully' });
  } catch (error) {
    console.error('Error rejecting contract:', error);
    return apiError('Failed to reject contract', 500);
  }
}
