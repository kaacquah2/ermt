import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { db } from '@/lib/proxy';
import { exportSchedules } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-reports')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const scheduleId = id;
    const [schedule] = await db
      .select()
      .from(exportSchedules)
      .where(and(eq(exportSchedules.id, scheduleId), eq(exportSchedules.userId, context.userId)))
      .limit(1);

    if (!schedule) {
      return apiError('Schedule not found', 404);
    }

    await db
      .delete(exportSchedules)
      .where(and(eq(exportSchedules.id, scheduleId), eq(exportSchedules.userId, context.userId)));

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'delete',
      entityType: 'export-schedule',
      entityId: scheduleId,
      ...metadata,
    });

    return apiSuccess({ message: 'Schedule deleted successfully' });
  } catch (error) {
    console.error('Error deleting schedule:', error);
    return apiError('Failed to delete schedule', 500);
  }
}
