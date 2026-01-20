import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { messages } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function POST(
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
    // Only mark as read if user is the recipient
    const [updated] = await db
      .update(messages)
      .set({
        isRead: true,
        readAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(messages.id, id),
          eq(messages.recipientId, context.userId)
        )
      )
      .returning();

    if (!updated) {
      return apiError('Message not found or unauthorized', 404);
    }

    return apiSuccess({ message: 'Message marked as read', data: updated });
  } catch (error) {
    console.error('Error marking message as read:', error);
    return apiError('Failed to mark message as read', 500);
  }
}
