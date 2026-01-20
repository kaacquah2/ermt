import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createCalendarEvent } from '@/lib/integrations/calendar';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-contract')) {
    return apiError('Forbidden', 403);
  }

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_calendar'))
      .limit(1);

    const body = await parseJsonBody<{
      title: string;
      description?: string;
      startDate: string;
      endDate?: string;
      location?: string;
      attendees?: string[];
      reminders?: Array<{
        method: 'email' | 'popup';
        minutes: number;
      }>;
      metadata?: Record<string, any>;
    }>(request);

    if (!body || !body.title || !body.startDate) {
      return apiError('Missing required fields: title, startDate', 400);
    }

    const result = await createCalendarEvent({
      title: body.title,
      description: body.description,
      startDate: new Date(body.startDate),
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      location: body.location,
      attendees: body.attendees,
      reminders: body.reminders,
      metadata: body.metadata,
    });

    return apiSuccess(result);
  } catch (error) {
    console.error('Error creating calendar event:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to create calendar event',
      500
    );
  }
}
