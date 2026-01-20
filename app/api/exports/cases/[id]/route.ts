import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { companies, contracts, customsDeclarations, exportCases, exportCaseSteps, shipments } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';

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
    const [row] = await db
      .select({
        id: exportCases.id,
        caseNumber: exportCases.caseNumber,
        status: exportCases.status,
        contractId: exportCases.contractId,
        shipmentId: exportCases.shipmentId,
        exporterCompanyId: exportCases.exporterCompanyId,
        notes: exportCases.notes,
        metadata: exportCases.metadata,
        createdAt: exportCases.createdAt,
        updatedAt: exportCases.updatedAt,
        contractNumber: contracts.contractNumber,
        commodity: contracts.commodity,
        quantity: contracts.quantity,
        unit: contracts.unit,
        shipDate: contracts.shipDate,
        destination: contracts.destination,
        shipmentNumber: shipments.shipmentNumber,
        shipmentStatus: shipments.status,
        exporterName: companies.name,
      })
      .from(exportCases)
      .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
      .leftJoin(shipments, eq(exportCases.shipmentId, shipments.id))
      .innerJoin(companies, eq(exportCases.exporterCompanyId, companies.id))
      .where(eq(exportCases.id, id))
      .limit(1);

    if (!row) return apiError('Export case not found', 404);

    const steps = await db
      .select()
      .from(exportCaseSteps)
      .where(eq(exportCaseSteps.exportCaseId, id));

    const [customs] = await db
      .select()
      .from(customsDeclarations)
      .where(eq(customsDeclarations.exportCaseId, id))
      .orderBy(desc(customsDeclarations.updatedAt))
      .limit(1);

    return apiSuccess({
      ...row,
      steps,
      customsDeclaration: customs || null,
    });
  } catch (error) {
    console.error('Error fetching export case:', error);
    return apiError('Failed to fetch export case', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-export-case')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<Partial<{
    shipmentId: string | null;
    notes: string | null;
    status: 'open' | 'in_progress' | 'blocked' | 'ready_for_release' | 'released' | 'cancelled';
    metadata: Record<string, any> | null;
  }>>(request);

  if (!body) return apiError('Invalid request body', 400);

  try {
    const [existing] = await db.select().from(exportCases).where(eq(exportCases.id, id)).limit(1);
    if (!existing) return apiError('Export case not found', 404);

    const [updated] = await db
      .update(exportCases)
      .set({
        shipmentId: body.shipmentId ?? undefined,
        notes: body.notes ?? undefined,
        status: (body.status as any) ?? undefined,
        metadata: (body.metadata as any) ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(exportCases.id, id))
      .returning();

    if (!updated) return apiError('Failed to update export case', 500);

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'EXPORT_CASE_UPDATE',
      entityType: 'export_case',
      entityId: id,
      changes: trackChanges(existing as any, body as any),
      ...reqMeta,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating export case:', error);
    return apiError('Failed to update export case', 500);
  }
}

