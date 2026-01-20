import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { auditLogs, users } from '@/lib/db/schema';
import { desc, eq, and, gte, lte } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-audit-logs')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get('entityType');
    const entityId = searchParams.get('entityId');
    const action = searchParams.get('action');
    const userId = searchParams.get('userId');
    const search = searchParams.get('search'); // General search term
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const limit = parseInt(searchParams.get('limit') || '1000');
    const offset = parseInt(searchParams.get('offset') || '0');

    let query = db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        changes: auditLogs.changes,
        metadata: auditLogs.metadata,
        userId: auditLogs.userId,
        userName: users.name,
        userEmail: users.email,
        ipAddress: auditLogs.ipAddress,
        userAgent: auditLogs.userAgent,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id));

    const conditions = [];

    // Apply filters
    if (entityType) {
      conditions.push(eq(auditLogs.entityType, entityType));
    }
    if (entityId) {
      conditions.push(eq(auditLogs.entityId, entityId));
    }
    if (action) {
      conditions.push(eq(auditLogs.action, action));
    }
    if (userId) {
      conditions.push(eq(auditLogs.userId, userId));
    }
    if (startDate) {
      conditions.push(gte(auditLogs.createdAt, new Date(startDate)) as any);
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      conditions.push(lte(auditLogs.createdAt, end) as any);
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    // Get total count for pagination
    const allLogs = await query.orderBy(desc(auditLogs.createdAt));

    // Apply search filter if provided (client-side filtering for now)
    let filteredLogs = allLogs;
    if (search) {
      const searchLower = search.toLowerCase();
      filteredLogs = allLogs.filter(log => {
        return (
          log.action?.toLowerCase().includes(searchLower) ||
          log.entityType?.toLowerCase().includes(searchLower) ||
          log.entityId?.toLowerCase().includes(searchLower) ||
          log.userName?.toLowerCase().includes(searchLower) ||
          log.userEmail?.toLowerCase().includes(searchLower) ||
          log.ipAddress?.toLowerCase().includes(searchLower) ||
          JSON.stringify(log.changes || {}).toLowerCase().includes(searchLower) ||
          JSON.stringify(log.metadata || {}).toLowerCase().includes(searchLower)
        );
      });
    }

    // Apply pagination
    const paginatedLogs = filteredLogs.slice(offset, offset + limit);

    return apiSuccess({
      logs: paginatedLogs,
      total: filteredLogs.length,
      limit,
      offset,
      hasMore: offset + limit < filteredLogs.length,
    });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    return apiError('Failed to fetch audit logs', 500);
  }
}
