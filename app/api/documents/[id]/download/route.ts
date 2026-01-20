import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * Document Download API
 * 
 * Retrieves file data from database and returns it as a downloadable file
 */

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-documents')) {
    return apiError('Forbidden', 403);
  }

  try {
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    if (!document) {
      return apiError('Document not found', 404);
    }

    if (!document.fileData) {
      return apiError('Document file data not found', 404);
    }

    // Log download activity
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'download',
      entityType: 'document',
      entityId: id,
      metadata: {
        fileName: document.fileName,
      },
      ...metadata,
    });

    // Convert buffer to response
    const fileData = document.fileData;
    let fileBuffer: Buffer;
    if (fileData && Buffer.isBuffer(fileData)) {
      fileBuffer = fileData;
    } else if (fileData && typeof fileData === 'object' && (fileData as object).constructor === Uint8Array) {
      fileBuffer = Buffer.from(fileData as Uint8Array);
    } else if (fileData && typeof fileData === 'string') {
      fileBuffer = Buffer.from(fileData, 'base64');
    } else if (fileData) {
      const arrBuffer = fileData as ArrayBuffer;
      fileBuffer = Buffer.from(arrBuffer);
    } else {
      return apiError('Document file data is empty', 404);
    }
    const mimeType = (document.mimeType as string) || 'application/octet-stream';
    const fileName = document.fileName || `document-${id}`;

    return new Response(new Uint8Array(fileBuffer), {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': fileBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error downloading document:', error);
    return apiError('Failed to download document', 500);
  }
}
