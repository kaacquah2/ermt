import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { contractApprovals, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  const { id } = await params;

  try {
    const approvals = await db
      .select({
        id: contractApprovals.id,
        department: contractApprovals.department,
        status: contractApprovals.status,
        comments: contractApprovals.comments,
        approvedAt: contractApprovals.approvedAt,
        createdAt: contractApprovals.createdAt,
        approverId: contractApprovals.approverId,
        approverName: users.name,
        approverEmail: users.email,
      })
      .from(contractApprovals)
      .leftJoin(users, eq(contractApprovals.approverId, users.id))
      .where(eq(contractApprovals.contractId, id));

    return apiSuccess(approvals);
  } catch (error) {
    console.error('Error fetching contract approvals:', error);
    return apiError('Failed to fetch contract approvals', 500);
  }
}
