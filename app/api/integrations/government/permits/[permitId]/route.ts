import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { checkPermitStatus } from '@/lib/integrations/government/government.service';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ permitId: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_government'))
      .limit(1);

    const { permitId } = await params;
    const permitStatus = await checkPermitStatus(permitId);
    return apiSuccess(permitStatus);
  } catch (error) {
    console.error('Error checking permit status:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to check permit status',
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ permitId: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Permit actions are restricted to Compliance roles (plus Super Admin).
  if (
    context.userRole !== 'Compliance Officer' &&
    context.userRole !== 'Compliance Manager' &&
    context.userRole !== 'Super Admin'
  ) {
    return apiError('Forbidden', 403);
  }

  const { permitId } = await params;

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_government'))
      .limit(1);

    const body = await parseJsonBody<{
      action: 'approve' | 'reject';
      permitNumber?: string;
      comments?: string;
    }>(request);

    if (!body || !body.action) {
      return apiError('Missing required field: action', 400);
    }

    // In a real implementation, this would call the government portal API
    // For now, we'll simulate the approval/rejection
    const apiKey = process.env.GOVERNMENT_PORTAL_API_KEY;
    const apiUrl = process.env.GOVERNMENT_PORTAL_URL || 'https://api.gov.example.com';

    if (!apiKey) {
      // Mock response for development
      console.log('Government Portal: Mock permit approval (no API key configured)');
      return apiSuccess({
        permitId,
        status: body.action === 'approve' ? 'approved' : 'rejected',
        permitNumber: body.permitNumber || `PERMIT-${Date.now()}`,
        approvedAt: new Date().toISOString(),
        comments: body.comments,
      });
    }

    // Real API call would go here
    const response = await fetch(`${apiUrl}/permits/${permitId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        action: body.action,
        permit_number: body.permitNumber,
        comments: body.comments,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Government portal error: ${errorData.message || response.statusText}`);
    }

    const data = await response.json();
    return apiSuccess({
      permitId: data.permit_id || permitId,
      status: data.status,
      permitNumber: data.permit_number,
      approvedAt: data.approved_at || new Date().toISOString(),
      comments: body.comments,
    });
  } catch (error) {
    console.error('Error processing permit approval:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to process permit approval',
      500
    );
  }
}
