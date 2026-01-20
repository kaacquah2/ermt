import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { warehouses } from '@/lib/db/schema';
import { asc, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewWarehouse } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (
    !hasPermission(context.userRole, 'view-warehouses') &&
    !hasPermission(context.userRole, 'view-warehouse-intakes')
  ) {
    return apiError('Forbidden', 403);
  }

  try {
    const data = await db.select().from(warehouses).orderBy(asc(warehouses.name));
    return apiSuccess(data);
  } catch (error) {
    console.error('Error fetching warehouses:', error);
    return apiError('Failed to fetch warehouses', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-warehouses')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<NewWarehouse>(request);
  if (!body) return apiError('Invalid request body', 400);

  if (!body.name) return apiError('Missing required field: name', 400);

  try {
    const [created] = await db
      .insert(warehouses)
      .values({
        name: body.name,
        location: body.location ?? undefined,
        city: body.city ?? undefined,
        country: body.country ?? 'Ghana',
        notes: body.notes ?? undefined,
        updatedAt: new Date(),
      })
      .returning();

    const meta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'warehouse',
      entityId: created.id,
      ...meta,
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error creating warehouse:', error);
    return apiError('Failed to create warehouse', 500);
  }
}

