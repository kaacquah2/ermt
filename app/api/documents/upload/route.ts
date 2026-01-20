import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents } from '@/lib/db/schema';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

/**
 * Document Upload API
 * 
 * Stores files directly in the database as binary data (bytea)
 * Supports file validation, size limits, and metadata storage
 */

// Maximum file size: 10MB (adjust as needed)
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

// Allowed MIME types for documents
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
];

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'upload-document')) {
    return apiError('Forbidden', 403);
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const contractId = formData.get('contractId') as string | null;
    const shipmentId = formData.get('shipmentId') as string | null;
    const type = formData.get('type') as string | null;
    const title = formData.get('title') as string | null;
    const number = formData.get('number') as string | null;

    if (!file || !type || typeof type !== 'string') {
      return apiError('File and document type are required', 400);
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return apiError(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`, 400);
    }

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return apiError(`File type ${file.type} is not allowed. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`, 400);
    }

    // Convert file to buffer for database storage
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // Store file in database
    const [newDocument] = await db
      .insert(documents)
      .values({
        contractId: contractId || undefined,
        shipmentId: shipmentId || undefined,
        type: type as any,
        number: number || undefined,
        title: title || file.name,
        fileData: fileBuffer,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        uploadedBy: context.userId,
        status: 'draft',
        metadata: {
          uploadedAt: new Date().toISOString(),
          originalName: file.name,
        },
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'upload',
      entityType: 'document',
      entityId: newDocument.id,
      metadata: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        documentType: type,
      },
      ...metadata,
    });

    return apiSuccess({
      message: 'Document uploaded successfully',
      document: {
        id: newDocument.id,
        type: newDocument.type,
        title: newDocument.title,
        fileName: newDocument.fileName,
        fileSize: newDocument.fileSize,
        mimeType: newDocument.mimeType,
        status: newDocument.status,
        createdAt: newDocument.createdAt,
      },
    }, 201);
  } catch (error) {
    console.error('Error uploading document:', error);
    return apiError('Failed to upload document', 500);
  }
}
