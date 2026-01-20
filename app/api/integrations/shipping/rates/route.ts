import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { getShippingRates } from '@/lib/integrations/shipping/shipping.service';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-shipments')) {
    return apiError('Forbidden', 403);
  }

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_shipping'))
      .limit(1);

    const body = await parseJsonBody<{
      origin: string;
      destination: string;
      weight: number;
      value: number;
    }>(request);

    if (!body || !body.origin || !body.destination || !body.weight || !body.value) {
      return apiError('Missing required fields: origin, destination, weight, value', 400);
    }

    const rates = await getShippingRates(
      body.origin,
      body.destination,
      body.weight,
      body.value
    );

    return apiSuccess(rates);
  } catch (error) {
    console.error('Error fetching shipping rates:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to fetch shipping rates',
      500
    );
  }
}
