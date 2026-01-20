import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { db } from '@/lib/proxy';
import { sessions, devices, users } from '@/lib/db/schema';
import { eq, and, gt, isNull, desc } from 'drizzle-orm';

/**
 * GET /api/admin/sessions
 * Get all active sessions (admin only)
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden: Only administrators can view all sessions', 403);
  }

  try {
    const now = new Date();
    const allSessions = await db
      .select({
        id: sessions.id,
        sessionToken: sessions.sessionToken,
        userId: sessions.userId,
        userName: users.name,
        userEmail: users.email,
        roleAtLogin: sessions.roleAtLogin,
        deviceId: sessions.deviceId,
        deviceName: devices.deviceName,
        ipAddress: sessions.ipAddress,
        location: sessions.location,
        userAgent: sessions.userAgent,
        createdAt: sessions.createdAt,
        lastActivityAt: sessions.lastActivityAt,
        expires: sessions.expires,
        revokedAt: sessions.revokedAt,
      })
      .from(sessions)
      .leftJoin(users, eq(sessions.userId, users.id))
      .leftJoin(devices, eq(sessions.deviceId, devices.id))
      .where(
        and(
          gt(sessions.expires, now),
          isNull(sessions.revokedAt)
        )
      )
      .orderBy(desc(sessions.lastActivityAt));

    return apiSuccess(allSessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return apiError('Failed to fetch sessions', 500);
  }
}
