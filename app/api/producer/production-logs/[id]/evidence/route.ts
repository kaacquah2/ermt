import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, producers, producerProductionLogs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

async function getProducerIdForUser(userId: string): Promise<string | null> {
  const [producer] = await db
    .select({ id: producers.id })
    .from(producers)
    .where(eq(producers.userId, userId))
    .limit(1);
  return producer?.id ?? null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-production-log')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [log] = await db
      .select()
      .from(producerProductionLogs)
      .where(eq(producerProductionLogs.id, id))
      .limit(1);

    if (!log) return apiError('Production log not found', 404);

    // Producers can only upload evidence for their own logs
    if (context.userRole === 'Producer (Local Supplier)') {
      const producerId = await getProducerIdForUser(context.userId);
      if (!producerId || log.producerId !== producerId) {
        return apiError('Forbidden', 403);
      }
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const lat = formData.get('lat') as string | null;
    const lng = formData.get('lng') as string | null;
    const accuracy = formData.get('accuracy') as string | null;
    const capturedAt = (formData.get('capturedAt') as string | null) || new Date().toISOString();

    if (!file) return apiError('File is required', 400);

    if (file.size > MAX_FILE_SIZE) {
      return apiError(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`, 400);
    }
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return apiError(`File type ${file.type} is not allowed`, 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const [doc] = await db
      .insert(documents)
      .values({
        contractId: log.contractId || undefined,
        type: 'production-evidence' as any,
        title: `Production evidence (${String(log.logDate)})`,
        fileData: fileBuffer,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        uploadedBy: context.userId,
        status: 'draft',
        metadata: {
          productionLogId: id,
          capturedAt,
          gps: lat && lng ? { lat: Number(lat), lng: Number(lng), accuracy: accuracy ? Number(accuracy) : undefined } : null,
          uploadedAt: new Date().toISOString(),
          source: 'producer-production-log',
        },
      })
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'upload',
      entityType: 'document',
      entityId: doc.id,
      metadata: {
        documentType: 'production-evidence',
        productionLogId: id,
        contractId: log.contractId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        capturedAt,
      },
      ...meta,
    });

    return apiSuccess(
      {
        message: 'Evidence uploaded successfully',
        document: {
          id: doc.id,
          fileName: doc.fileName,
          fileSize: doc.fileSize,
          mimeType: doc.mimeType,
          createdAt: doc.createdAt,
          metadata: doc.metadata,
        },
      },
      201
    );
  } catch (error) {
    console.error('Error uploading evidence:', error);
    return apiError('Failed to upload evidence', 500);
  }
}

