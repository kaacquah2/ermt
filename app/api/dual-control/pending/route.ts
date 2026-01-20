import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { getPendingRequestsForApprover } from '@/lib/dual-control';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * GET /api/dual-control/pending
 * Get pending dual control requests for current user (as approver)
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const requests = await getPendingRequestsForApprover(context.userId);

    // Enrich with user information
    const enrichedRequests = await Promise.all(
      requests.map(async (req) => {
        const initiator = await db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, req.initiatorId))
          .limit(1);

        return {
          ...req,
          initiator: initiator[0] || null,
        };
      })
    );

    return apiSuccess(enrichedRequests);
  } catch (error) {
    console.error('Error fetching pending requests:', error);
    return apiError('Failed to fetch pending requests', 500);
  }
}
