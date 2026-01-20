import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { messages } from '@/lib/db/schema';
import { hasPermission } from '@/lib/rbac';
import { eq, or, and, sql } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-messages')) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get('conversationId');

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      send({ type: 'connected', message: 'Connected to message stream' });

      // Poll for new messages every 2 seconds
      const interval = setInterval(async () => {
        try {
          if (conversationId) {
            // Stream messages for a specific conversation
            const newMessages = await db
              .select()
              .from(messages)
              .where(
                and(
                  or(
                    eq(messages.senderId, context.userId),
                    eq(messages.recipientId, context.userId)
                  ),
                  sql`${messages.createdAt} > NOW() - INTERVAL '10 seconds'`
                )
              )
              .orderBy(sql`${messages.createdAt} DESC`)
              .limit(10);

            if (newMessages.length > 0) {
              send({ type: 'messages', data: newMessages });
            }
          } else {
            // Stream unread message count
            const unreadCount = await db
              .select({ count: sql<number>`count(*)` })
              .from(messages)
              .where(and(eq(messages.recipientId, context.userId), eq(messages.isRead, false)));

            if (unreadCount[0]?.count > 0) {
              send({ type: 'unread_count', count: unreadCount[0].count });
            }
          }
        } catch (error) {
          console.error('Error polling messages:', error);
          send({ type: 'error', message: 'Error fetching messages' });
        }
      }, 2000);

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
