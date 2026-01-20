import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { companies, contracts, exportCases, exportCaseSteps, shipments, tasks } from '@/lib/db/schema';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

const DEFAULT_STEPS = [
  'registration_verification',
  'contract_validation',
  'permits_certificates_checklist',
  'customs_declaration',
  'port_shipping_clearance',
  'final_export_release_gate',
] as const;

function getStepOwnerRole(step: (typeof DEFAULT_STEPS)[number]) {
  switch (step) {
    case 'registration_verification':
      return 'Compliance Officer';
    case 'contract_validation':
      return 'Operations Officer';
    case 'permits_certificates_checklist':
      return 'Compliance Officer';
    case 'customs_declaration':
      return 'Compliance Officer';
    case 'port_shipping_clearance':
      return 'Logistics Officer';
    case 'final_export_release_gate':
      return 'Operations Manager';
  }
}

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-export-cases')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    const conditions: any[] = [];
    if (status) conditions.push(eq(exportCases.status, status as any));

    const rows =
      conditions.length > 0
        ? await db
            .select({
              id: exportCases.id,
              caseNumber: exportCases.caseNumber,
              status: exportCases.status,
              contractId: exportCases.contractId,
              shipmentId: exportCases.shipmentId,
              exporterCompanyId: exportCases.exporterCompanyId,
              createdAt: exportCases.createdAt,
              updatedAt: exportCases.updatedAt,
              contractNumber: contracts.contractNumber,
              commodity: contracts.commodity,
              destination: contracts.destination,
              shipDate: contracts.shipDate,
              shipmentNumber: shipments.shipmentNumber,
              exporterName: companies.name,
            })
            .from(exportCases)
            .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
            .leftJoin(shipments, eq(exportCases.shipmentId, shipments.id))
            .innerJoin(companies, eq(exportCases.exporterCompanyId, companies.id))
            .where(and(...conditions))
            .orderBy(desc(exportCases.updatedAt))
        : await db
            .select({
              id: exportCases.id,
              caseNumber: exportCases.caseNumber,
              status: exportCases.status,
              contractId: exportCases.contractId,
              shipmentId: exportCases.shipmentId,
              exporterCompanyId: exportCases.exporterCompanyId,
              createdAt: exportCases.createdAt,
              updatedAt: exportCases.updatedAt,
              contractNumber: contracts.contractNumber,
              commodity: contracts.commodity,
              destination: contracts.destination,
              shipDate: contracts.shipDate,
              shipmentNumber: shipments.shipmentNumber,
              exporterName: companies.name,
            })
            .from(exportCases)
            .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
            .leftJoin(shipments, eq(exportCases.shipmentId, shipments.id))
            .innerJoin(companies, eq(exportCases.exporterCompanyId, companies.id))
            .orderBy(desc(exportCases.updatedAt));

    return apiSuccess({
      cases: rows,
      summary: {
        total: rows.length,
        open: rows.filter((r) => r.status === 'open').length,
        inProgress: rows.filter((r) => r.status === 'in_progress').length,
        blocked: rows.filter((r) => r.status === 'blocked').length,
        readyForRelease: rows.filter((r) => r.status === 'ready_for_release').length,
        released: rows.filter((r) => r.status === 'released').length,
      },
    });
  } catch (error) {
    console.error('Error listing export cases:', error);
    return apiError('Failed to list export cases', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-export-case')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<{
    contractId: string;
    shipmentId?: string | null;
    exporterCompanyId: string;
    notes?: string | null;
  }>(request);

  if (!body?.contractId || !body?.exporterCompanyId) {
    return apiError('Missing required fields: contractId, exporterCompanyId', 400);
  }

  try {
    const year = new Date().getFullYear();
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(exportCases);

    const caseNumber = `CASE-${year}-${String(Number(count || 0) + 1).padStart(4, '0')}`;

    const [created] = await db
      .insert(exportCases)
      .values({
        caseNumber,
        contractId: body.contractId,
        shipmentId: body.shipmentId ?? undefined,
        exporterCompanyId: body.exporterCompanyId,
        status: 'open' as any,
        createdBy: context.userId,
        notes: body.notes ?? undefined,
        updatedAt: new Date(),
      })
      .returning();

    if (!created) return apiError('Failed to create export case', 500);

    // Create default steps
    await db.insert(exportCaseSteps).values(
      DEFAULT_STEPS.map((s) => ({
        exportCaseId: created.id,
        step: s as any,
        status: 'pending' as any,
      }))
    );

    // Create tasks for each step (system tells staff what to do)
    await db.insert(tasks).values(
      DEFAULT_STEPS.map((s, idx) => ({
        title: `Export case ${created.caseNumber}: ${s.replace(/_/g, ' ')}`,
        description: 'Complete this Ghana export workflow step in-system.',
        priority: idx === DEFAULT_STEPS.length - 1 ? ('high' as any) : ('medium' as any),
        status: 'open' as any,
        assigneeRole: getStepOwnerRole(s) as any,
        entityType: 'export_case',
        entityId: created.id,
        createdBy: context.userId,
        metadata: { exportCaseId: created.id, step: s },
      }))
    );

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'EXPORT_CASE_CREATE',
      entityType: 'export_case',
      entityId: created.id,
      metadata: { caseNumber: created.caseNumber, contractId: created.contractId, shipmentId: created.shipmentId },
      ...reqMeta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating export case:', error);
    return apiError('Failed to create export case', 500);
  }
}

