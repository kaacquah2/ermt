import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, producers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * Producer Contract Acceptance API
 * Allows producers to accept contracts assigned to them
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only producers can accept contracts
  if (context.userRole !== 'Producer (Local Supplier)') {
    return apiError('Only producers can accept contracts', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{ comments?: string }>(request);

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

    // Check if contract is in a valid state for acceptance
    if (contract.status !== 'draft' && contract.status !== 'pending') {
      return apiError(`Contract cannot be accepted in ${contract.status} status`, 400);
    }

    // Update contract status to active (accepted contracts become active)
    // Note: 'accepted' is not in the enum, so we use 'active' which represents an accepted contract
    const [updated] = await db
      .update(contracts)
      .set({
        status: 'active', // Using 'active' as the accepted state
        updatedAt: new Date(),
      })
      .where(eq(contracts.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'accept',
      entityType: 'contract',
      entityId: id,
      metadata: {
        ...metadata,
        comments: body?.comments,
        previousStatus: contract.status,
        newStatus: 'active', // Contract accepted and now active
      },
    });

    return apiSuccess({ 
      message: 'Contract accepted successfully',
      contract: updated 
    });
  } catch (error) {
    console.error('Error accepting contract:', error);
    return apiError('Failed to accept contract', 500);
  }
}
