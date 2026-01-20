import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, contractApprovals, producers, buyers } from '@/lib/db/schema';
import { eq, and, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission, getRequiredApprovalDepartments } from '@/lib/rbac';
import type { NewContract } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Role-based data filtering
    let conditions = [];
    
    // Producers only see their own contracts
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select()
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);
      
      if (producer) {
        conditions.push(eq(contracts.producerId, producer.id));
      } else {
        // Producer user but no producer record - return empty
        return apiSuccess([]);
      }
    }
    
    // Buyers only see their own contracts
    if (context.userRole === 'Foreign Buyer') {
      const [buyer] = await db
        .select()
        .from(buyers)
        .where(eq(buyers.userId, context.userId))
        .limit(1);
      
      if (buyer) {
        conditions.push(eq(contracts.buyerId, buyer.id));
      } else {
        // Buyer user but no buyer record - return empty
        return apiSuccess([]);
      }
    }
    
    // Other roles (operations-manager, ceo, etc.) see all contracts
    // No additional filtering needed

    const allContracts = conditions.length > 0
      ? await db.select().from(contracts).where(and(...conditions))
      : await db.select().from(contracts);
    
    return apiSuccess(allContracts);
  } catch (error) {
    console.error('Error fetching contracts:', error);
    return apiError('Failed to fetch contracts', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-contract')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<NewContract>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Generate contract number
    const year = new Date().getFullYear();
    const allContracts = await db.select().from(contracts);
    const contractsArray = Array.isArray(allContracts) ? allContracts : [];
    const count = contractsArray.length;
    const contractNumber = `EXP-${year}-${String(count + 1).padStart(3, '0')}`;

    const result = await db
      .insert(contracts)
      .values({
        ...body,
        contractNumber,
        createdBy: context.userId,
        status: 'draft',
      })
      .returning();
    const newContract = Array.isArray(result) ? result[0] : (result as any)[0];
    if (!newContract) {
      return apiError('Failed to create contract', 500);
    }

    // Create approval records for required departments
    const requiredDepartments = getRequiredApprovalDepartments();
    const approvalRecords = requiredDepartments.map((dept) => ({
      contractId: newContract.id,
      department: dept,
      approverId: context.userId, // Will be updated when actual approver approves
      status: 'pending' as const,
    }));

    await db.insert(contractApprovals).values(approvalRecords);

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'contract',
      entityId: newContract.id,
      ...metadata,
    });

    return apiSuccess(newContract, 201);
  } catch (error) {
    console.error('Error creating contract:', error);
    return apiError('Failed to create contract', 500);
  }
}
