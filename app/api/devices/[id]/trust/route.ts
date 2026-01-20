import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { trustDevice } from '@/lib/session-manager';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { db } from '@/lib/proxy';
import { devices } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

/**
 * POST /api/devices/[id]/trust
 * Mark device as trusted
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  try {
    // Verify device belongs to user
    const device = await db
      .select()
      .from(devices)
      .where(
        and(
          eq(devices.id, id),
          eq(devices.userId, context.userId)
        )
      )
      .limit(1);

    if (device.length === 0) {
      return apiError('Device not found or access denied', 404);
    }

    await trustDevice(id);

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'DEVICE_TRUSTED',
      entityType: 'device',
      entityId: id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        deviceName: device[0].deviceName,
      },
    });

    return apiSuccess({ message: 'Device marked as trusted' });
  } catch (error) {
    console.error('Error trusting device:', error);
    return apiError('Failed to trust device', 500);
  }
}
