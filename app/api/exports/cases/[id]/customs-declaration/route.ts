import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contracts, customsDeclarations, documents, exportCases } from '@/lib/db/schema';
import { desc, eq, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

function makeDocStatusFromCustomsStatus(status: string) {
  if (status === 'approved') return 'verified';
  if (status === 'rejected') return 'rejected';
  return 'draft';
}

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
    const [cd] = await db
      .select()
      .from(customsDeclarations)
      .where(eq(customsDeclarations.exportCaseId, id))
      .orderBy(desc(customsDeclarations.updatedAt))
      .limit(1);

    return apiSuccess(cd || null);
  } catch (error) {
    console.error('Error fetching customs declaration:', error);
    return apiError('Failed to fetch customs declaration', 500);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-customs-declaration')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<{
    status?: 'draft' | 'submitted' | 'approved' | 'rejected';
    hsCode?: string | null;
    goodsDescription?: string | null;
    quantity?: number | string | null;
    unit?: string | null;
    currency?: string | null;
    fobValue?: number | string | null;
    incoterms?: string | null;
    originCountry?: string | null;
    destinationCountry?: string | null;
    portOfLoading?: string | null;
    portOfDischarge?: string | null;
    exporterName?: string | null;
    exporterTin?: string | null;
    buyerName?: string | null;
    buyerCountry?: string | null;
    dutiesAndLevies?: Record<string, any> | null;
    payload?: Record<string, any> | null;
  }>(request);

  if (!body) return apiError('Invalid request body', 400);

  try {
    const [caseRow] = await db
      .select({ contractId: exportCases.contractId, caseNumber: exportCases.caseNumber, shipmentId: exportCases.shipmentId })
      .from(exportCases)
      .where(eq(exportCases.id, id))
      .limit(1);

    if (!caseRow) return apiError('Export case not found', 404);

    const year = new Date().getFullYear();
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customsDeclarations);
    const declarationNumber = `CD-${year}-${String(Number(count || 0) + 1).padStart(6, '0')}`;

    const status = body.status ?? 'draft';
    const now = new Date();

    const [created] = await db
      .insert(customsDeclarations)
      .values({
        exportCaseId: id,
        declarationNumber,
        status: status as any,
        hsCode: body.hsCode ?? undefined,
        goodsDescription: body.goodsDescription ?? undefined,
        quantity: body.quantity != null ? String(body.quantity) : undefined,
        unit: body.unit ?? undefined,
        currency: body.currency ?? undefined,
        fobValue: body.fobValue != null ? String(body.fobValue) : undefined,
        incoterms: body.incoterms ?? undefined,
        originCountry: body.originCountry ?? undefined,
        destinationCountry: body.destinationCountry ?? undefined,
        portOfLoading: body.portOfLoading ?? undefined,
        portOfDischarge: body.portOfDischarge ?? undefined,
        exporterName: body.exporterName ?? undefined,
        exporterTin: body.exporterTin ?? undefined,
        buyerName: body.buyerName ?? undefined,
        buyerCountry: body.buyerCountry ?? undefined,
        dutiesAndLevies: (body.dutiesAndLevies as any) ?? undefined,
        payload: (body.payload as any) ?? undefined,
        submittedAt: status === 'submitted' ? now : undefined,
        approvedAt: status === 'approved' ? now : undefined,
        rejectedAt: status === 'rejected' ? now : undefined,
        createdBy: context.userId,
        updatedAt: now,
      })
      .returning();

    if (!created) return apiError('Failed to create customs declaration', 500);

    // Mirror as a document (so checklist is document-backed)
    const existingDoc = await db
      .select({ id: documents.id })
      .from(documents)
      .where(eq(documents.number, created.declarationNumber))
      .limit(1);

    if (existingDoc.length > 0) {
      await db
        .update(documents)
        .set({
          contractId: caseRow.contractId,
          shipmentId: caseRow.shipmentId ?? undefined,
          type: 'customs-declaration' as any,
          title: `Customs Declaration (${created.declarationNumber})`,
          documentUrl: `/exports/cases/${id}/customs-declaration/print`,
          status: makeDocStatusFromCustomsStatus(created.status as any),
          uploadedBy: context.userId,
          verifiedBy: created.status === 'approved' ? context.userId : null,
          verifiedAt: created.status === 'approved' ? now : null,
          updatedAt: now,
          metadata: {
            exportCaseId: id,
            customsDeclarationId: created.id,
          },
        })
        .where(eq(documents.id, existingDoc[0].id));
    } else {
      await db.insert(documents).values({
        contractId: caseRow.contractId,
        shipmentId: caseRow.shipmentId ?? undefined,
        type: 'customs-declaration' as any,
        number: created.declarationNumber,
        title: `Customs Declaration (${created.declarationNumber})`,
        documentUrl: `/exports/cases/${id}/customs-declaration/print`,
        status: makeDocStatusFromCustomsStatus(created.status as any),
        uploadedBy: context.userId,
        verifiedBy: created.status === 'approved' ? context.userId : null,
        verifiedAt: created.status === 'approved' ? now : null,
        metadata: {
          exportCaseId: id,
          customsDeclarationId: created.id,
        },
      });
    }

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'CUSTOMS_DECLARATION_CREATE',
      entityType: 'export_case',
      entityId: id,
      metadata: { declarationNumber: created.declarationNumber, status: created.status },
      ...reqMeta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating customs declaration:', error);
    return apiError('Failed to create customs declaration', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-customs-declaration')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;
  const body = await parseJsonBody<Partial<{
    status: 'draft' | 'submitted' | 'approved' | 'rejected';
    hsCode: string | null;
    goodsDescription: string | null;
    quantity: number | string | null;
    unit: string | null;
    currency: string | null;
    fobValue: number | string | null;
    incoterms: string | null;
    originCountry: string | null;
    destinationCountry: string | null;
    portOfLoading: string | null;
    portOfDischarge: string | null;
    exporterName: string | null;
    exporterTin: string | null;
    buyerName: string | null;
    buyerCountry: string | null;
    dutiesAndLevies: Record<string, any> | null;
    payload: Record<string, any> | null;
  }>>(request);

  if (!body) return apiError('Invalid request body', 400);

  try {
    const [existing] = await db
      .select()
      .from(customsDeclarations)
      .where(eq(customsDeclarations.exportCaseId, id))
      .orderBy(desc(customsDeclarations.updatedAt))
      .limit(1);

    if (!existing) return apiError('No customs declaration found for this case', 404);

    const now = new Date();
    const status = body.status ?? (existing.status as any);

    const [updated] = await db
      .update(customsDeclarations)
      .set({
        status: status as any,
        hsCode: body.hsCode ?? undefined,
        goodsDescription: body.goodsDescription ?? undefined,
        quantity: body.quantity != null ? String(body.quantity) : body.quantity === null ? null : undefined,
        unit: body.unit ?? undefined,
        currency: body.currency ?? undefined,
        fobValue: body.fobValue != null ? String(body.fobValue) : body.fobValue === null ? null : undefined,
        incoterms: body.incoterms ?? undefined,
        originCountry: body.originCountry ?? undefined,
        destinationCountry: body.destinationCountry ?? undefined,
        portOfLoading: body.portOfLoading ?? undefined,
        portOfDischarge: body.portOfDischarge ?? undefined,
        exporterName: body.exporterName ?? undefined,
        exporterTin: body.exporterTin ?? undefined,
        buyerName: body.buyerName ?? undefined,
        buyerCountry: body.buyerCountry ?? undefined,
        dutiesAndLevies: (body.dutiesAndLevies as any) ?? undefined,
        payload: (body.payload as any) ?? undefined,
        submittedAt: status === 'submitted' && !existing.submittedAt ? now : undefined,
        approvedAt: status === 'approved' && !existing.approvedAt ? now : undefined,
        rejectedAt: status === 'rejected' && !existing.rejectedAt ? now : undefined,
        updatedAt: now,
      })
      .where(eq(customsDeclarations.id, existing.id))
      .returning();

    if (!updated) return apiError('Failed to update customs declaration', 500);

    // Keep matching document status in sync (best-effort)
    await db
      .update(documents)
      .set({
        status: makeDocStatusFromCustomsStatus(updated.status as any),
        verifiedBy: updated.status === 'approved' ? context.userId : null,
        verifiedAt: updated.status === 'approved' ? now : null,
        updatedAt: now,
      })
      .where(eq(documents.number, updated.declarationNumber));

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'CUSTOMS_DECLARATION_UPDATE',
      entityType: 'export_case',
      entityId: id,
      metadata: { declarationNumber: updated.declarationNumber, status: updated.status },
      ...reqMeta,
    });

    return apiSuccess(updated);
  } catch (error) {
    console.error('Error updating customs declaration:', error);
    return apiError('Failed to update customs declaration', 500);
  }
}

