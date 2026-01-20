import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { notifications } from '@/lib/db/schema';
import { hasPermission } from '@/lib/rbac';
import { eq, desc, and, sql, gt } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-notifications')) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let lastSeenAt: Date | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Send initial connection message
      send({ type: 'connected', message: 'Connected to notification stream' });

      // Establish a baseline so we only stream "new" notifications from this point onward.
      // (The notifications page already does an initial fetch for history.)
      try {
        const [latest] = await db
          .select({ createdAt: notifications.createdAt })
          .from(notifications)
          .where(eq(notifications.userId, context.userId))
          .orderBy(desc(notifications.createdAt))
          .limit(1);
        lastSeenAt = latest?.createdAt ?? null;
      } catch (error) {
        console.error('Error initializing notification stream baseline:', error);
        lastSeenAt = null;
      }

      // Poll for new notifications every 5 seconds
      const interval = setInterval(async () => {
        try {
          // Fetch unread notifications created after the last one we saw
          let whereClause = and(
            eq(notifications.userId, context.userId),
            eq(notifications.isRead, false)
          );

          if (lastSeenAt) {
            whereClause = and(whereClause, gt(notifications.createdAt, lastSeenAt));
          }

          const newNotifications = await db
            .select()
            .from(notifications)
            .where(whereClause)
            .orderBy(desc(notifications.createdAt))
            .limit(20);

          if (newNotifications.length > 0) {
            // Update last seen timestamp (results are ordered newest-first)
            lastSeenAt = newNotifications[0].createdAt ?? lastSeenAt;

            // Send new notifications
            send({
              type: 'notifications',
              data: newNotifications.map(n => ({
                id: n.id,
                type: n.type,
                title: n.title,
                message: n.message,
                link: n.link,
                linkLabel: n.linkLabel,
                entityType: n.entityType,
                entityId: n.entityId,
                isRead: n.isRead,
                createdAt: n.createdAt?.toISOString(),
              })),
            });
          }

          // Also send unread count
          const [unreadCount] = await db
            .select({ count: sql<number>`count(*)` })
            .from(notifications)
            .where(and(
              eq(notifications.userId, context.userId),
              eq(notifications.isRead, false)
            ));

          send({
            type: 'unread_count',
            count: Number(unreadCount?.count || 0),
          });
        } catch (error) {
          console.error('Error polling notifications:', error);
          send({ type: 'error', message: 'Error fetching notifications' });
        }
      }, 5000);

      // Cleanup on close
      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
