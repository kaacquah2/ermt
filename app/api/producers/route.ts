import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producers } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewProducer } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  try {
    const allProducers = await db.select().from(producers);
    return apiSuccess(allProducers);
  } catch (error) {
    console.error('Error fetching producers:', error);
    return apiError('Failed to fetch producers', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-producer')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<NewProducer>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  try {
    const [newProducer] = await db
      .insert(producers)
      .values({
        ...body,
        userId: body.userId || context.userId,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'producer',
      entityId: newProducer.id,
      ...metadata,
    });

    return apiSuccess(newProducer, 201);
  } catch (error) {
    console.error('Error creating producer:', error);
    return apiError('Failed to create producer', 500);
  }
}
