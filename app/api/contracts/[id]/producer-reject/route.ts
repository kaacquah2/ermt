import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, producers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * Producer Contract Rejection API
 * Allows producers to reject contracts assigned to them
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only producers can reject contracts
  if (context.userRole !== 'Producer (Local Supplier)') {
    return apiError('Only producers can reject contracts', 403);
  }

  const body = await parseJsonBody<{ reason?: string; comments?: string }>(request);

  if (!body?.reason && !body?.comments) {
    return apiError('Reason or comments are required for rejection', 400);
  }

  const { id } = await params;

  try {
    // Get the contract
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, id))
      .limit(1);

    if (!contract) {
      return apiError('Contract not found', 404);
    }

    // Verify the producer is assigned to this contract
    const [producer] = await db
      .select()
      .from(producers)
      .where(and(
        eq(producers.id, contract.producerId),
        eq(producers.userId, context.userId)
      ))
      .limit(1);

    if (!producer) {
      return apiError('You are not assigned to this contract', 403);
    }

    // Check if contract is in a valid state for rejection
    if (contract.status !== 'draft' && contract.status !== 'pending') {
      return apiError(`Contract cannot be rejected in ${contract.status} status`, 400);
    }

    // Update contract status to cancelled (rejected contracts are cancelled)
    // Note: 'rejected' is not in the enum, so we use 'cancelled' for rejected contracts
    const [updated] = await db
      .update(contracts)
      .set({
        status: 'cancelled', // Using 'cancelled' as the rejected state
        notes: body.comments 
          ? `${contract.notes || ''}\n\nRejection Reason: ${body.reason || 'Not specified'}\nComments: ${body.comments}`.trim()
          : contract.notes,
        updatedAt: new Date(),
      })
      .where(eq(contracts.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'reject',
      entityType: 'contract',
      entityId: id,
      metadata: {
        ...metadata,
        reason: body.reason,
        comments: body.comments,
        previousStatus: contract.status,
        newStatus: 'cancelled', // Contract rejected and cancelled
      },
    });

    return apiSuccess({ 
      message: 'Contract rejected successfully',
      contract: updated 
    });
  } catch (error) {
    console.error('Error rejecting contract:', error);
    return apiError('Failed to reject contract', 500);
  }
}
