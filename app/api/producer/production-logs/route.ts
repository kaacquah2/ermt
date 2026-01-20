import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producers, producerProductionLogs } from '@/lib/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewProducerProductionLog } from '@/lib/db/schema';

async function getProducerIdForUser(userId: string): Promise<string | null> {
  const [producer] = await db
    .select({ id: producers.id })
    .from(producers)
    .where(eq(producers.userId, userId))
    .limit(1);
  return producer?.id ?? null;
}

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-production-logs')) {
    return apiError('Forbidden', 403);
  }

  try {
    const url = new URL(request.url);
    const producerIdParam = url.searchParams.get('producerId');

    // Producers can only view their own logs.
    const producerId =
      context.userRole === 'Producer (Local Supplier)'
        ? await getProducerIdForUser(context.userId)
        : producerIdParam;

    if (!producerId) {
      return apiSuccess([]);
    }

    const data = await db
      .select()
      .from(producerProductionLogs)
      .where(eq(producerProductionLogs.producerId, producerId))
      .orderBy(desc(producerProductionLogs.logDate), desc(producerProductionLogs.createdAt));

    return apiSuccess(data);
  } catch (error) {
    console.error('Error fetching production logs:', error);
    return apiError('Failed to fetch production logs', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-production-log')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<
    Pick<NewProducerProductionLog, 'logDate' | 'quantity' | 'unit' | 'notes' | 'contractId'> & {
      producerId?: string;
    }
  >(request);
  if (!body) return apiError('Invalid request body', 400);

  try {
    const producerId =
      context.userRole === 'Producer (Local Supplier)'
        ? await getProducerIdForUser(context.userId)
        : body.producerId;

    if (!producerId) {
      return apiError('Producer profile not found', 400);
    }

    if (!body.logDate || !body.quantity || !body.unit) {
      return apiError('Missing required fields: logDate, quantity, unit', 400);
    }

    const [created] = await db
      .insert(producerProductionLogs)
      .values({
        producerId,
        contractId: body.contractId ?? undefined,
        // logDate is a DATE in DB; expect YYYY-MM-DD (avoid timezone shifts)
        logDate: body.logDate as any,
        quantity: String(body.quantity),
        unit: body.unit,
        notes: body.notes ?? undefined,
        createdBy: context.userId,
        updatedAt: new Date(),
      })
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'producer-production-log',
      entityId: created.id,
      metadata: {
        producerId,
      },
      ...meta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating production log:', error);
    return apiError('Failed to create production log', 500);
  }
}

