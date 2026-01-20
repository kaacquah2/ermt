import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, contractApprovals, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission, canApproveContract } from '@/lib/rbac';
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

  const body = await parseJsonBody<{ department: string; comments?: string }>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get contract
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, id))
      .limit(1);

    if (!contract) {
      return apiError('Contract not found', 404);
    }

    // Get user approval limit
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    // Check if user can approve this contract
    const contractValue = Number(contract.totalValue);
    if (!canApproveContract(context.userRole, contractValue, user?.approvalLimit ? Number(user.approvalLimit) : null)) {
      return apiError('Contract value exceeds your approval limit', 403);
    }

    // Update approval
    const [updatedApproval] = await db
      .update(contractApprovals)
      .set({
        status: 'approved',
        approverId: context.userId,
        comments: body.comments,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(contractApprovals.contractId, id),
          eq(contractApprovals.department, body.department)
        )
      )
      .returning();

    if (!updatedApproval) {
      return apiError('Approval record not found', 404);
    }

    // Check if all approvals are complete
    const allApprovals = await db
      .select()
      .from(contractApprovals)
      .where(eq(contractApprovals.contractId, id));

    const allApproved = allApprovals.every((a) => a.status === 'approved');

    if (allApproved && contract.status === 'draft') {
      // Update contract status to pending
      await db
        .update(contracts)
        .set({
          status: 'pending',
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, id));
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'approve',
      entityType: 'contract',
      entityId: id,
      metadata: {
        department: body.department,
        comments: body.comments,
      },
      ...metadata,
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
          'approved',
          body.comments
        );
      }
    } catch (error) {
      // Don't fail the request if email fails
      console.error('Error sending approval email:', error);
    }

    return apiSuccess({ message: 'Contract approved successfully', approval: updatedApproval });
  } catch (error) {
    console.error('Error approving contract:', error);
    return apiError('Failed to approve contract', 500);
  }
}
