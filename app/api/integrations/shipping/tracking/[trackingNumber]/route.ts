import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { getTrackingInfo } from '@/lib/integrations/shipping/shipping.service';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ trackingNumber: string }> }
) {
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

    const { trackingNumber } = await params;
    const trackingInfo = await getTrackingInfo(trackingNumber);
    return apiSuccess(trackingInfo);
  } catch (error) {
    console.error('Error fetching tracking info:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to fetch tracking info',
      500
    );
  }
}
