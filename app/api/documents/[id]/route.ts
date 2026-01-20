import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

/**
 * Document Management API
 * 
 * Get, update, and delete individual documents
 */

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-documents')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    if (!document) {
      return apiError('Document not found', 404);
    }

    // Don't return file data in GET - use download endpoint for that
    const { fileData, ...docWithoutData } = document;

    return apiSuccess({
      ...docWithoutData,
      hasFile: !!fileData,
      downloadUrl: `/api/documents/${id}/download`,
    });
  } catch (error) {
    console.error('Error fetching document:', error);
    return apiError('Failed to fetch document', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'upload-document')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<Partial<typeof documents.$inferInsert>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    // Get existing document for audit log
    const [existing] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    if (!existing) {
      return apiError('Document not found', 404);
    }

    // Don't allow updating fileData through PATCH - use upload endpoint
    const { fileData, ...updateData } = body;

    const [updated] = await db
      .update(documents)
      .set({
        ...updateData,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, id))
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'document',
      entityId: id,
      changes: trackChanges(existing, updateData),
      ...metadata,
    });

    // Don't return file data
    const { fileData: _, ...docWithoutData } = updated;

    return apiSuccess(docWithoutData);
  } catch (error) {
    console.error('Error updating document:', error);
    return apiError('Failed to update document', 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'upload-document')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [deleted] = await db
      .delete(documents)
      .where(eq(documents.id, id))
      .returning();

    if (!deleted) {
      return apiError('Document not found', 404);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'document',
      entityId: id,
      metadata: {
        fileName: deleted.fileName,
      },
      ...metadata,
    });

    return apiSuccess({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Error deleting document:', error);
    return apiError('Failed to delete document', 500);
  }
}
