import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { companies } from '@/lib/db/schema';
import { apiError, apiSuccess, parseJsonBody, requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { eq } from 'drizzle-orm';

/**
 * GET /api/companies/[id]
 * Get company details
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { id } = await params;
    const [company] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    if (!company) return apiError('Company not found', 404);
    return apiSuccess(company);
  } catch (error) {
    console.error('Error fetching company:', error);
    return apiError('Failed to fetch company', 500);
  }
}

/**
 * PATCH /api/companies/[id]
 * Update company
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Record<string, any>>(request);
  if (!body) return apiError('Invalid request body', 400);

  try {
    const { id } = await params;

    const [existing] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    if (!existing) return apiError('Company not found', 404);

    const updateData: any = { updatedAt: new Date() };
    for (const k of [
      'name',
      'registrationNumber',
      'taxId',
      'address',
      'city',
      'country',
      'phone',
      'email',
      'website',
      'status',
      'notes',
    ]) {
      if (body[k] !== undefined) updateData[k] = body[k];
    }

    const [updatedCompany] = await db.update(companies).set(updateData).where(eq(companies.id, id)).returning();

    const md = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'COMPANY_UPDATE',
      entityType: 'company',
      entityId: id,
      ipAddress: md.ipAddress,
      userAgent: md.userAgent,
      changes: trackChanges(existing as any, updateData as any),
    });

    return apiSuccess(updatedCompany);
  } catch (error) {
    console.error('Error updating company:', error);
    return apiError('Failed to update company', 500);
  }
}

/**
 * DELETE /api/companies/[id]
 * Delete company
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { id } = await params;
    const [deletedCompany] = await db.delete(companies).where(eq(companies.id, id)).returning();
    if (!deletedCompany) return apiError('Company not found', 404);

    const md = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'COMPANY_DELETE',
      entityType: 'company',
      entityId: id,
      ipAddress: md.ipAddress,
      userAgent: md.userAgent,
      metadata: { name: deletedCompany.name, registrationNumber: deletedCompany.registrationNumber },
    });

    return apiSuccess({ message: 'Company deleted successfully' });
  } catch (error) {
    console.error('Error deleting company:', error);
    return apiError('Failed to delete company', 500);
  }
}
