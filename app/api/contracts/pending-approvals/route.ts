import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, contractApprovals } from '@/lib/db/schema';
import { eq, inArray } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    // Get all pending approvals
    const pendingApprovals = await db
      .select({
        contractId: contractApprovals.contractId,
      })
      .from(contractApprovals)
      .where(eq(contractApprovals.status, 'pending'));

    // Get unique contract IDs
    const uniqueContractIds = [
      ...new Set(pendingApprovals.map((a) => a.contractId)),
    ];

    if (uniqueContractIds.length === 0) {
      return apiSuccess({
        count: 0,
        contracts: [],
      });
    }

    // Get contract details for unique contracts
    const contractsWithPending = await db
      .select({
        id: contracts.id,
        contractNumber: contracts.contractNumber,
      })
      .from(contracts)
      .where(inArray(contracts.id, uniqueContractIds));

    return apiSuccess({
      count: uniqueContractIds.length,
      contracts: contractsWithPending,
    });
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    return apiError('Failed to fetch pending approvals', 500);
  }
}
