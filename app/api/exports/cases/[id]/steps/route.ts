import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contractApprovals, contracts, customsDeclarations, documents, exportCases, exportCaseSteps, invoices, payments, shipments } from '@/lib/db/schema';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { getChecklistForCommodity } from '@/lib/ghana/export-checklist';

const STEP_ORDER = [
  'registration_verification',
  'contract_validation',
  'permits_certificates_checklist',
  'customs_declaration',
  'port_shipping_clearance',
  'final_export_release_gate',
] as const;

function stepIndex(step: string) {
  return STEP_ORDER.indexOf(step as any);
}

async function canCompleteChecklistStep(exportCaseId: string): Promise<{ ok: boolean; missing: string[] }> {
  const [c] = await db
    .select({
      contractId: exportCases.contractId,
      shipmentId: exportCases.shipmentId,
      commodity: contracts.commodity,
    })
    .from(exportCases)
    .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
    .where(eq(exportCases.id, exportCaseId))
    .limit(1);

  if (!c) return { ok: false, missing: ['case_not_found'] };

  const docs = await db
    .select({ type: documents.type, status: documents.status })
    .from(documents)
    .where(c.shipmentId ? or(eq(documents.contractId, c.contractId), eq(documents.shipmentId, c.shipmentId)) : eq(documents.contractId, c.contractId));

  const checklist = getChecklistForCommodity(c.commodity);
  const missing = checklist
    .filter((i) => i.required)
    .filter((i) => {
      const verified = docs.some((d) => i.documentTypes.includes(d.type as any) && d.status === 'verified');
      return !verified;
    })
    .map((i) => i.id);

  return { ok: missing.length === 0, missing };
}

async function canCompleteContractValidationStep(exportCaseId: string): Promise<{ ok: boolean; reason?: string }> {
  const [row] = await db
    .select({
      contractId: exportCases.contractId,
      contractStatus: contracts.status,
    })
    .from(exportCases)
    .innerJoin(contracts, eq(exportCases.contractId, contracts.id))
    .where(eq(exportCases.id, exportCaseId))
    .limit(1);

  if (!row) return { ok: false, reason: 'Export case not found' };
  if (row.contractStatus !== 'active') return { ok: false, reason: 'Contract must be active (signed) to pass validation' };

  const approvals = await db
    .select({ status: contractApprovals.status })
    .from(contractApprovals)
    .where(eq(contractApprovals.contractId, row.contractId));

  // If approvals exist, require all approved
  if (approvals.length > 0 && !approvals.every((a) => a.status === 'approved')) {
    return { ok: false, reason: 'All contract approvals must be approved before validation' };
  }

  return { ok: true };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-export-cases')) return apiError('Forbidden', 403);

  const { id } = await params;
  const steps = await db.select().from(exportCaseSteps).where(eq(exportCaseSteps.exportCaseId, id));
  return apiSuccess(steps);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'complete-export-case-step')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<{
    step: string;
    status: 'pending' | 'completed' | 'rejected' | 'requires_changes';
    notes?: string;
  }>(request);

  if (!body?.step || !body?.status) return apiError('Missing required fields: step, status', 400);
  if (!STEP_ORDER.includes(body.step as any)) return apiError('Invalid step', 400);

  try {
    const caseRow = await db.select().from(exportCases).where(eq(exportCases.id, id)).limit(1);
    if (caseRow.length === 0) return apiError('Export case not found', 404);

    // Enforce sequential completion for "completed"
    if (body.status === 'completed') {
      const idx = stepIndex(body.step);
      if (idx > 0) {
        const prevSteps = STEP_ORDER.slice(0, idx);
        const prevRows = await db
          .select()
          .from(exportCaseSteps)
          .where(and(eq(exportCaseSteps.exportCaseId, id), inArray(exportCaseSteps.step, prevSteps as any)));
        const allPrevCompleted = prevRows.every((s) => s.status === 'completed');
        if (!allPrevCompleted) {
          return apiError('Previous steps must be completed first', 400);
        }
      }

      // Step-specific gate checks
      if (body.step === 'contract_validation') {
        const check = await canCompleteContractValidationStep(id);
        if (!check.ok) {
          return apiError(check.reason || 'Contract validation failed', 400);
        }
      }

      if (body.step === 'permits_certificates_checklist') {
        const check = await canCompleteChecklistStep(id);
        if (!check.ok) {
          return apiError(`Checklist incomplete: missing ${check.missing.join(', ')}`, 400);
        }
      }

      if (body.step === 'customs_declaration') {
        const [cd] = await db
          .select()
          .from(customsDeclarations)
          .where(eq(customsDeclarations.exportCaseId, id))
          .orderBy(desc(customsDeclarations.updatedAt))
          .limit(1);
        if (!cd || (cd.status !== 'submitted' && cd.status !== 'approved')) {
          return apiError('Customs declaration must be submitted before completing this step', 400);
        }
      }

      if (body.step === 'final_export_release_gate') {
        const [c] = await db
          .select({
            shipmentId: exportCases.shipmentId,
            contractId: exportCases.contractId,
          })
          .from(exportCases)
          .where(eq(exportCases.id, id))
          .limit(1);

        // Minimal shipping confirmation: shipment exists and not pending
        if (!c?.shipmentId) return apiError('Shipment must be linked before export release', 400);
        const [sh] = await db
          .select()
          .from(shipments)
          .where(eq(shipments.id, c.shipmentId))
          .limit(1);
        if (!sh) return apiError('Shipment not found', 404);
        if (sh.status === 'pending') return apiError('Shipping not confirmed (shipment still pending)', 400);

        // Escrow/payment confirmation (scoped to this contract)
        const escrow = await db
          .select({ count: sql<number>`count(*)` })
          .from(payments)
          .innerJoin(invoices, eq(payments.invoiceId, invoices.id))
          .where(
            and(
              eq(invoices.contractId, c.contractId),
              sql`${payments.paymentMethod} ILIKE '%escrow%'`,
              inArray(payments.status, ['confirmed', 'processing', 'completed'] as any)
            )
          );
        if (!escrow[0]?.count || Number(escrow[0].count) === 0) {
          return apiError('Escrow payment not confirmed', 400);
        }
      }
    }

    const [updated] = await db
      .update(exportCaseSteps)
      .set({
        status: body.status as any,
        notes: body.notes,
        completedBy: body.status === 'completed' ? context.userId : null,
        completedAt: body.status === 'completed' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(and(eq(exportCaseSteps.exportCaseId, id), eq(exportCaseSteps.step, body.step as any)))
      .returning();

    if (!updated) return apiError('Step not found', 404);

    // Update export case overall status
    const allSteps = await db.select().from(exportCaseSteps).where(eq(exportCaseSteps.exportCaseId, id));
    const allCompleted = allSteps.every((s) => s.status === 'completed');
    const anyRejectedOrChanges = allSteps.some((s) => s.status === 'rejected' || s.status === 'requires_changes');

    let nextCaseStatus: any = caseRow[0].status;
    if (allCompleted) nextCaseStatus = 'released';
    else if (anyRejectedOrChanges) nextCaseStatus = 'blocked';
    else if (allSteps.filter((s) => s.status === 'completed').length >= STEP_ORDER.length - 1) nextCaseStatus = 'ready_for_release';
    else if (allSteps.some((s) => s.status === 'completed')) nextCaseStatus = 'in_progress';

    await db.update(exportCases).set({ status: nextCaseStatus, updatedAt: new Date() }).where(eq(exportCases.id, id));

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'EXPORT_CASE_STEP_UPDATE',
      entityType: 'export_case',
      entityId: id,
      metadata: { step: body.step, status: body.status, notes: body.notes },
      ...reqMeta,
    });

    return apiSuccess({ step: updated, exportCaseStatus: nextCaseStatus });
  } catch (error) {
    console.error('Error updating export case step:', error);
    return apiError('Failed to update step', 500);
  }
}

