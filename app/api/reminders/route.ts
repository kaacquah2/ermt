import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { db } from '@/lib/proxy';
import { reminders } from '@/lib/db/schema';
import { eq, and, gte, sql } from 'drizzle-orm';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import type { NewReminder } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get('entityType');
    const entityId = searchParams.get('entityId');
    const upcoming = searchParams.get('upcoming') === 'true';

    let query = db
      .select()
      .from(reminders)
      .where(eq(reminders.userId, context.userId));

    if (entityType) {
      query = db
        .select()
        .from(reminders)
        .where(and(
          eq(reminders.userId, context.userId),
          eq(reminders.entityType, entityType)
        ));
    }

    if (entityId) {
      query = db
        .select()
        .from(reminders)
        .where(and(
          eq(reminders.userId, context.userId),
          eq(reminders.entityId, entityId)
        ));
    }

    if (upcoming) {
      const now = new Date();
      query = db
        .select()
        .from(reminders)
        .where(and(
          eq(reminders.userId, context.userId),
          gte(reminders.dueDate, now),
          eq(reminders.isCompleted, false)
        ));
    }

    const userReminders = await query;

    // Sort by due date
    userReminders.sort((a, b) => 
      a.dueDate.getTime() - b.dueDate.getTime()
    );

    return apiSuccess(userReminders);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    return apiError('Failed to fetch reminders', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await parseJsonBody<Omit<NewReminder, 'userId'>>(request);
    
    if (!body) {
      return apiError('Invalid request body', 400);
    }
    
    const { entityType, entityId, dueDate, message, priority } = body;

    if (!entityType || !entityId || !dueDate || !message) {
      return apiError('Missing required fields', 400);
    }

    const [newReminder] = await db
      .insert(reminders)
      .values({
        ...body,
        userId: context.userId,
        priority: priority || 'medium',
        isCompleted: false,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'reminder',
      entityId: newReminder.id,
      ...metadata,
    });

    return apiSuccess(newReminder, 201);
  } catch (error) {
    console.error('Error creating reminder:', error);
    return apiError('Failed to create reminder', 500);
  }
}
