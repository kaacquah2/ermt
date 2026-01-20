import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, documents, exportCases, shipments } from '@/lib/db/schema';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { getChecklistForCommodity } from '@/lib/ghana/export-checklist';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-export-cases')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [c] = await db
      .select({
        id: exportCases.id,
        contractId: exportCases.contractId,
        shipmentId: exportCases.shipmentId,
        commodity: contracts.commodity,
      })
      .from(exportCases)
      .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
      .where(eq(exportCases.id, id))
      .limit(1);

    if (!c) return apiError('Export case not found', 404);

    const docs = await db
      .select({
        id: documents.id,
        type: documents.type,
        title: documents.title,
        status: documents.status,
        contractId: documents.contractId,
        shipmentId: documents.shipmentId,
        createdAt: documents.createdAt,
        verifiedAt: documents.verifiedAt,
      })
      .from(documents)
      .where(c.shipmentId ? or(eq(documents.contractId, c.contractId), eq(documents.shipmentId, c.shipmentId)) : eq(documents.contractId, c.contractId))
      .orderBy(desc(documents.createdAt));

    const checklist = getChecklistForCommodity(c.commodity);
    const evaluated = checklist.map((item) => {
      const matching = docs.filter((d) => item.documentTypes.includes(d.type as any));
      const verified = matching.some((d) => d.status === 'verified');
      return {
        ...item,
        satisfied: verified,
        matchingDocuments: matching,
      };
    });

    const requiredMissing = evaluated.filter((i) => i.required && !i.satisfied);

    return apiSuccess({
      exportCaseId: id,
      commodity: c.commodity,
      requiredMissingCount: requiredMissing.length,
      checklist: evaluated,
    });
  } catch (error) {
    console.error('Error building export checklist:', error);
    return apiError('Failed to build checklist', 500);
  }
}

