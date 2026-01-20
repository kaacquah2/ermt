import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { payments } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'process-payment')) {
    return apiError('Forbidden', 403);
  }

  const { invoiceId } = await params;

  try {
    const invoicePayments = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId));

    return apiSuccess(invoicePayments);
  } catch (error) {
    console.error('Error fetching invoice payments:', error);
    return apiError('Failed to fetch invoice payments', 500);
  }
}
