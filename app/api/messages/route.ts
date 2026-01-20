import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { messages, users } from '@/lib/db/schema';
import { eq, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import { notifyNewMessage } from '@/lib/notifications';
import type { NewMessage } from '@/lib/db/schema';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-messages')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get messages where user is sender or recipient
    const userMessages = await db
      .select()
      .from(messages)
      .where(
        or(
          eq(messages.senderId, context.userId),
          eq(messages.recipientId, context.userId)
        )
      );

    return apiSuccess(userMessages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    return apiError('Failed to fetch messages', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'send-message')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Omit<NewMessage, 'senderId'>>(request);
  if (!body || !body.recipientId || !body.body) {
    return apiError('Invalid request body', 400);
  }

  try {
    const [newMessage] = await db
      .insert(messages)
      .values({
        ...body,
        senderId: context.userId,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'message',
      entityId: newMessage.id,
      ...metadata,
    });

    // Notify recipient of new message
    try {
      const [sender] = await db
        .select()
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);

      await notifyNewMessage(
        newMessage.id,
        newMessage.recipientId,
        sender?.name || 'Someone'
      );
    } catch (error) {
      // Don't fail the request if notification fails
      console.error('Error sending notification:', error);
    }

    return apiSuccess(newMessage, 201);
  } catch (error) {
    console.error('Error creating message:', error);
    return apiError('Failed to send message', 500);
  }
}
