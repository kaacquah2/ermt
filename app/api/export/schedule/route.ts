import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { db } from '@/lib/proxy';
import { exportSchedules } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-reports')) {
    return apiError('Forbidden', 403);
  }

  try {
    const rows = await db
      .select()
      .from(exportSchedules)
      .where(eq(exportSchedules.userId, context.userId))
      .orderBy(desc(exportSchedules.createdAt));

    return apiSuccess(
      rows.map((r) => ({
        ...r,
        // Align with previous API shape (client often expects ISO strings)
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
        updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
        lastRun: r.lastRun instanceof Date ? r.lastRun.toISOString() : r.lastRun,
        nextRun: r.nextRun instanceof Date ? r.nextRun.toISOString() : r.nextRun,
      }))
    );
  } catch (error) {
    console.error('Error fetching scheduled exports:', error);
    return apiError('Failed to fetch scheduled exports', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-reports')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      name: string;
      reportConfig: any;
      schedule: any;
      format?: string;
      email?: string;
    }>(request);
    
    if (!body) {
      return apiError('Invalid request body', 400);
    }
    
    const { name, reportConfig, schedule, format, email } = body;

    if (!name || !reportConfig || !schedule) {
      return apiError('Missing required fields', 400);
    }

    const nextRun = calculateNextRun(schedule);

    const [created] = await db
      .insert(exportSchedules)
      .values({
        userId: context.userId,
        name,
        reportConfig,
        schedule,
        format: format || 'csv',
        email: email || context.userEmail,
        isActive: true,
        lastRun: null,
        nextRun,
      })
      .returning();

    if (!created) {
      return apiError('Failed to create scheduled export', 500);
    }

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'export-schedule',
      entityId: created.id,
      ...metadata,
    });

    return apiSuccess(
      {
        ...created,
        createdAt: created.createdAt instanceof Date ? created.createdAt.toISOString() : created.createdAt,
        updatedAt: created.updatedAt instanceof Date ? created.updatedAt.toISOString() : created.updatedAt,
        lastRun: created.lastRun instanceof Date ? created.lastRun.toISOString() : created.lastRun,
        nextRun: created.nextRun instanceof Date ? created.nextRun.toISOString() : created.nextRun,
      },
      201
    );
  } catch (error) {
    console.error('Error creating scheduled export:', error);
    return apiError('Failed to create scheduled export', 500);
  }
}

function calculateNextRun(schedule: { frequency: string; time: string; dayOfWeek?: number }): Date {
  const now = new Date();
  const [hours, minutes] = schedule.time.split(':').map(Number);
  
  let nextRun = new Date();
  nextRun.setHours(hours, minutes, 0, 0);

  if (schedule.frequency === 'daily') {
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }
  } else if (schedule.frequency === 'weekly') {
    const targetDay = schedule.dayOfWeek || 0; // 0 = Sunday
    const currentDay = now.getDay();
    const daysUntilTarget = (targetDay - currentDay + 7) % 7;
    nextRun.setDate(now.getDate() + (daysUntilTarget || 7));
  } else if (schedule.frequency === 'monthly') {
    nextRun.setMonth(now.getMonth() + 1);
  }

  return nextRun;
}
