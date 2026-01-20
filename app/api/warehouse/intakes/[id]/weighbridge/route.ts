import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, warehouseIntakes, weighbridgeRecords } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'];

type WeighbridgeInput = {
  ticketNumber?: string | null;
  vehiclePlate?: string | null;
  grossWeight?: string | number | null;
  tareWeight?: string | number | null;
  netWeight: string | number;
  unit?: string | null;
  weighedAt?: string | null;
  capturedAt?: string | null;
  lat?: string | null;
  lng?: string | null;
  accuracy?: string | null;
};

async function parseWeighbridgeRequest(request: NextRequest): Promise<{
  input: WeighbridgeInput | null;
  file: File | null;
}> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const file = (formData.get('file') as File | null) || null;
    const input: WeighbridgeInput = {
      ticketNumber: (formData.get('ticketNumber') as string | null) ?? null,
      vehiclePlate: (formData.get('vehiclePlate') as string | null) ?? null,
      grossWeight: (formData.get('grossWeight') as string | null) ?? null,
      tareWeight: (formData.get('tareWeight') as string | null) ?? null,
      netWeight: (formData.get('netWeight') as string | null) ?? '',
      unit: (formData.get('unit') as string | null) ?? null,
      weighedAt: (formData.get('weighedAt') as string | null) ?? null,
      capturedAt: (formData.get('capturedAt') as string | null) ?? null,
      lat: (formData.get('lat') as string | null) ?? null,
      lng: (formData.get('lng') as string | null) ?? null,
      accuracy: (formData.get('accuracy') as string | null) ?? null,
    };
    return { input, file };
  }
  const input = await parseJsonBody<WeighbridgeInput>(request);
  return { input, file: null };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-weighbridge-record')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [intake] = await db.select().from(warehouseIntakes).where(eq(warehouseIntakes.id, id)).limit(1);
    if (!intake) return apiError('Warehouse intake not found', 404);

    const { input, file } = await parseWeighbridgeRequest(request);
    if (!input) return apiError('Invalid request body', 400);

    if (input.netWeight === null || input.netWeight === undefined || String(input.netWeight).trim() === '') {
      return apiError('Missing required field: netWeight', 400);
    }

    const unit = (input.unit || 'kg').toString();
    const weighedAt = input.weighedAt ? new Date(input.weighedAt) : new Date();
    const capturedAt = input.capturedAt || new Date().toISOString();

    const [record] = await db
      .insert(weighbridgeRecords)
      .values({
        intakeId: id,
        ticketNumber: input.ticketNumber ?? undefined,
        vehiclePlate: input.vehiclePlate ?? undefined,
        grossWeight: input.grossWeight != null && String(input.grossWeight).trim() !== '' ? String(input.grossWeight) : undefined,
        tareWeight: input.tareWeight != null && String(input.tareWeight).trim() !== '' ? String(input.tareWeight) : undefined,
        netWeight: String(input.netWeight),
        unit,
        weighedAt,
        recordedBy: context.userId,
        metadata: {
          capturedAt,
          gps:
            input.lat && input.lng
              ? { lat: Number(input.lat), lng: Number(input.lng), accuracy: input.accuracy ? Number(input.accuracy) : undefined }
              : null,
        },
      })
      .returning();

    // Optionally store a ticket photo/PDF in documents table
    let ticketDocumentId: string | null = null;
    if (file) {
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
          contractId: intake.contractId || undefined,
          type: 'weighbridge-ticket' as any,
          title: `Weighbridge ticket (${intake.intakeNumber})`,
          fileData: fileBuffer,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          uploadedBy: context.userId,
          status: 'draft',
          metadata: {
            intakeId: id,
            weighbridgeRecordId: record.id,
            capturedAt,
            gps:
              input.lat && input.lng
                ? { lat: Number(input.lat), lng: Number(input.lng), accuracy: input.accuracy ? Number(input.accuracy) : undefined }
                : null,
          },
        })
        .returning();
      ticketDocumentId = doc.id;

      // Attach in record metadata as convenience pointer
      await db
        .update(weighbridgeRecords)
        .set({
          metadata: {
            ...(record.metadata || {}),
            ticketDocumentId,
          },
        })
        .where(eq(weighbridgeRecords.id, record.id));
    }

    // Move intake forward
    if (intake.status === 'pending') {
      await db
        .update(warehouseIntakes)
        .set({ status: 'weighed' as any, updatedAt: new Date() })
        .where(eq(warehouseIntakes.id, id));
    }

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'WEIGHBRIDGE_RECORD_CREATE',
      entityType: 'warehouse-intake',
      entityId: id,
      metadata: {
        intakeNumber: intake.intakeNumber,
        weighbridgeRecordId: record.id,
        netWeight: record.netWeight,
        unit: record.unit,
        ticketDocumentId,
      },
      ...meta,
    });

    return apiSuccess({ record, ticketDocumentId }, 201);
  } catch (error) {
    console.error('Error creating weighbridge record:', error);
    return apiError('Failed to create weighbridge record', 500);
  }
}

