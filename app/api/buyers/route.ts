import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { buyers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewBuyer } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country');
    const status = searchParams.get('status');

    // Apply filters if provided
    if (country || status) {
      const conditions = [];
      if (country) {
        conditions.push(eq(buyers.country, country));
      }
      if (status) {
        conditions.push(eq(buyers.status, status));
      }
      const allBuyers = conditions.length > 0
        ? await db.select().from(buyers).where(and(...conditions))
        : await db.select().from(buyers);
      return apiSuccess(allBuyers);
    }

    const allBuyers = await db.select().from(buyers);
    return apiSuccess(allBuyers);
  } catch (error) {
    console.error('Error fetching buyers:', error);
    return apiError('Failed to fetch buyers', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-contract')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<NewBuyer>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.name || !body.email || !body.country) {
    return apiError('Missing required fields: name, email, country', 400);
  }

  try {
    const [newBuyer] = await db
      .insert(buyers)
      .values({
        ...body,
        userId: body.userId || context.userId,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'buyer',
      entityId: newBuyer.id,
      ...metadata,
    });

    return apiSuccess(newBuyer, 201);
  } catch (error) {
    console.error('Error creating buyer:', error);
    return apiError('Failed to create buyer', 500);
  }
}
