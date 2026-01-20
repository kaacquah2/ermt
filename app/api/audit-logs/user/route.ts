import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { auditLogs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    // Get user-specific audit logs
    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.userId, context.userId))
      .orderBy(auditLogs.createdAt)
      .limit(limit)
      .offset(offset);

    return apiSuccess(logs);
  } catch (error) {
    console.error('Error fetching user audit logs:', error);
    return apiError('Failed to fetch audit logs', 500);
  }
}
