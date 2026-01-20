import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { applyForExportPermit } from '@/lib/integrations/government/government.service';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-contract')) {
    return apiError('Forbidden', 403);
  }

  try {
    // DB-backed integration config read (source of truth for deployment mode/config)
    await db
      .select({ key: systemSettings.key })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'integration_government'))
      .limit(1);

    const body = await parseJsonBody<{
      contractId: string;
      commodity: string;
      quantity: number;
      unit: string;
      origin: string;
      destination: string;
      exporterName: string;
      exporterId: string;
      documents: Array<{
        type: string;
        documentId: string;
        url?: string;
      }>;
    }>(request);

    if (!body || !body.contractId || !body.commodity || !body.quantity || !body.unit) {
      return apiError(
        'Missing required fields: contractId, commodity, quantity, unit',
        400
      );
    }

    const result = await applyForExportPermit({
      contractId: body.contractId,
      commodity: body.commodity,
      quantity: body.quantity,
      unit: body.unit,
      origin: body.origin || 'Ghana',
      destination: body.destination,
      exporterName: body.exporterName,
      exporterId: body.exporterId,
      documents: body.documents || [],
    });

    return apiSuccess(result);
  } catch (error) {
    console.error('Error applying for export permit:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to apply for export permit',
      500
    );
  }
}
