import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { messages } from '@/lib/db/schema';
import { eq, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-messages')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const [message] = await db
      .select()
      .from(messages)
      .where(eq(messages.id, id))
      .limit(1);

    if (!message) {
      return apiError('Message not found', 404);
    }

    // Only allow access if user is sender or recipient
    if (message.senderId !== context.userId && message.recipientId !== context.userId) {
      return apiError('Forbidden', 403);
    }

    // Mark as read if user is recipient and message is unread
    if (message.recipientId === context.userId && !message.isRead) {
      await db
        .update(messages)
        .set({
          isRead: true,
          readAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(messages.id, id));
    }

    return apiSuccess(message);
  } catch (error) {
    console.error('Error fetching message:', error);
    return apiError('Failed to fetch message', 500);
  }
}
