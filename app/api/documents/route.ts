import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents } from '@/lib/db/schema';
import { eq, and, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import type { NewDocument } from '@/lib/db/schema';

/**
 * Documents API
 * 
 * List and manage documents
 */

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-documents')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const contractId = searchParams.get('contractId');
    const shipmentId = searchParams.get('shipmentId');
    const type = searchParams.get('type');

    let query = db.select().from(documents);

    // Build query with filters
    const conditions = [];
    if (contractId) {
      conditions.push(eq(documents.contractId, contractId));
    }
    if (shipmentId) {
      conditions.push(eq(documents.shipmentId, shipmentId));
    }
    if (type) {
      conditions.push(eq(documents.type, type as any));
    }

    const allDocuments = conditions.length > 0
      ? await db.select().from(documents).where(and(...conditions))
      : await db.select().from(documents);

    // Don't return file data in list - only metadata
    const documentsList = allDocuments.map(({ fileData, ...doc }) => ({
      ...doc,
      hasFile: !!fileData,
    }));

    return apiSuccess(documentsList);
  } catch (error) {
    console.error('Error fetching documents:', error);
    return apiError('Failed to fetch documents', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'upload-document')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Omit<NewDocument, 'uploadedBy'>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    const [newDocument] = await db
      .insert(documents)
      .values({
        ...body,
        uploadedBy: context.userId,
      })
      .returning();

    // Don't return file data
    const { fileData, ...docWithoutData } = newDocument;

    return apiSuccess(docWithoutData, 201);
  } catch (error) {
    console.error('Error creating document:', error);
    return apiError('Failed to create document', 500);
  }
}
