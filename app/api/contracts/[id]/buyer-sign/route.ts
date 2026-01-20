import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, buyers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * Buyer Contract Signing API
 * Allows buyers to digitally sign contracts
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only buyers can sign contracts
  if (context.userRole !== 'Foreign Buyer') {
    return apiError('Only buyers can sign contracts', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{ signature?: string; ipAddress?: string }>(request);
  
  if (!body) {
    return apiError('Invalid request body', 400);
  }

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

    // Verify the buyer is assigned to this contract
    const [buyer] = await db
      .select()
      .from(buyers)
      .where(and(
        eq(buyers.id, contract.buyerId),
        eq(buyers.userId, context.userId)
      ))
      .limit(1);

    if (!buyer) {
      return apiError('You are not assigned to this contract', 403);
    }

    // Check if contract is in a valid state for signing
    if (contract.status !== 'pending' && contract.status !== 'active') {
      return apiError(`Contract cannot be signed in ${contract.status} status. Contract must be pending or active.`, 400);
    }

    // Get request metadata for signature record
    const metadata = getRequestMetadata(request);
    const signature = body.signature || 'Digital signature recorded';

    // Update contract status to active (signed contracts become active)
    // Note: 'signed' is not in the enum, so we use 'active' which represents a signed contract
    const [updated] = await db
      .update(contracts)
      .set({
        status: 'active', // Contract signed and now active
        activatedAt: contract.activatedAt ?? new Date(),
        notes: contract.notes 
          ? `${contract.notes}\n\n--- Digital Signature ---\nSigned by: ${buyer.name} (${buyer.email})\nSigned at: ${new Date().toISOString()}\nIP Address: ${metadata.ipAddress || 'N/A'}\nSignature: ${signature}`.trim()
          : `--- Digital Signature ---\nSigned by: ${buyer.name} (${buyer.email})\nSigned at: ${new Date().toISOString()}\nIP Address: ${metadata.ipAddress || 'N/A'}\nSignature: ${signature}`,
        updatedAt: new Date(),
      })
      .where(eq(contracts.id, id))
      .returning();

    await createAuditLog({
      userId: context.userId,
      action: 'sign',
      entityType: 'contract',
      entityId: id,
      metadata: {
        ...metadata,
        signature: signature,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        previousStatus: contract.status,
        newStatus: 'active', // Contract signed and now active
      },
    });

    return apiSuccess({ 
      message: 'Contract signed successfully',
      contract: updated 
    });
  } catch (error) {
    console.error('Error signing contract:', error);
    return apiError('Failed to sign contract', 500);
  }
}
