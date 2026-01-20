import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, contractApprovals, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { notifyContractStatusChange } from '@/lib/notifications';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, id))
      .limit(1);

    if (!contract) {
      return apiError('Contract not found', 404);
    }

    // Get approvals for this contract
    const approvals = await db
      .select()
      .from(contractApprovals)
      .where(eq(contractApprovals.contractId, id));

    return apiSuccess({ ...contract, approvals });
  } catch (error) {
    console.error('Error fetching contract:', error);
    return apiError('Failed to fetch contract', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof contracts.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing contract for audit log
    const [existing] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Contract not found', 404);
    }

    const updateData: Partial<typeof contracts.$inferInsert> = {
      ...body,
      updatedAt: new Date(),
    };
    // If transitioning into active, set activatedAt once (used for delivery progress alerts)
    if (body.status === 'active' && existing.status !== 'active' && !existing.activatedAt) {
      (updateData as any).activatedAt = new Date();
    }

    const [updated] = await db
      .update(contracts)
      .set({
        ...updateData,
      })
      .where(eq(contracts.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'contract',
      entityId: id,
      changes: trackChanges(existing, body),
      ...metadata,
    });

    // Notify users if status changed
    if (body.status && body.status !== existing.status) {
      try {
        // Get users to notify (contract creator and related users)
        const userIdsToNotify = [existing.createdBy].filter(Boolean);
        
        await notifyContractStatusChange(
          updated.id,
          updated.contractNumber,
          body.status,
          userIdsToNotify
        );
      } catch (error) {
        // Don't fail the request if notification fails
        console.error('Error sending notification:', error);
      }
    }

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating contract:', error);
    return apiError('Failed to update contract', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'delete-contract')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const deleted = await db
      .delete(contracts)
      .where(eq(contracts.id, id))
      .returning();
    
    const deletedArray = Array.isArray(deleted) ? deleted : [];
    if (deletedArray.length === 0) {
      return apiError('Contract not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'contract',
      entityId: id,
      ...metadata,
    });

    return apiSuccess({ message: 'Contract deleted successfully' });
  } catch (error) {
    console.error('Error deleting contract:', error);
    return apiError('Failed to delete contract', 500);
  }
}
