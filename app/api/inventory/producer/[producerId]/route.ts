import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { producerInventory } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ producerId: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  const { producerId } = await params;

  try {
    const inventory = await db
      .select()
      .from(producerInventory)
      .where(eq(producerInventory.producerId, producerId));

    return apiSuccess(inventory);
  } catch (error) {
    console.error('Error fetching producer inventory:', error);
    return apiError('Failed to fetch producer inventory', 500);
  }
}
