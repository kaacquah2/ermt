import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producerInventory, producers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewProducerInventory } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Producers can view their own inventory, operations managers can view all
  if (context.userRole === 'Producer (Local Supplier)') {
    // Producers can view their own inventory
  } else if (!hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const producerId = searchParams.get('producerId');
    const commodity = searchParams.get('commodity');
    const status = searchParams.get('status');

    let conditions = [];
    
    // Role-based data filtering: Producers only see their own inventory
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select()
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);
      
      if (producer) {
        conditions.push(eq(producerInventory.producerId, producer.id));
      } else {
        // Producer user but no producer record - return empty
        return apiSuccess([]);
      }
    } else if (producerId) {
      // Operations managers and other roles can filter by producerId if provided
      conditions.push(eq(producerInventory.producerId, producerId));
    }
    
    if (commodity) {
      conditions.push(eq(producerInventory.commodity, commodity));
    }
    if (status) {
      conditions.push(eq(producerInventory.status, status));
    }

    const allInventory = conditions.length > 0
      ? await db.select().from(producerInventory).where(and(...conditions))
      : await db.select().from(producerInventory);

    return apiSuccess(allInventory);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    return apiError('Failed to fetch inventory', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'edit-producer')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<NewProducerInventory>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.producerId || !body.commodity || !body.quantity || !body.unit) {
    return apiError('Missing required fields: producerId, commodity, quantity, unit', 400);
  }

  try {
    const [newInventory] = await db
      .insert(producerInventory)
      .values(body)
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'inventory',
      entityId: newInventory.id,
      ...metadata,
    });

    return apiSuccess(newInventory, 201);
  } catch (error) {
    console.error('Error creating inventory:', error);
    return apiError('Failed to create inventory', 500);
  }
}
