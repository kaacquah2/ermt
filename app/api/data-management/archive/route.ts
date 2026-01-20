import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { archiveContracts, archiveInvoices, archiveShipments, archiveInactiveBuyers } from '@/lib/data-management/archiving';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'delete-contract')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      entityType: 'contract' | 'invoice' | 'shipment' | 'buyer';
      archiveDate?: string;
      status?: string[];
      dryRun?: boolean;
      inactiveDays?: number;
    }>(request);

    if (!body || !body.entityType) {
      return apiError('entityType is required', 400);
    }

    const options = {
      archiveDate: body.archiveDate ? new Date(body.archiveDate) : undefined,
      status: body.status,
      dryRun: body.dryRun ?? false,
    };

    let result;

    switch (body.entityType) {
      case 'contract':
        result = await archiveContracts(options);
        break;
      case 'invoice':
        result = await archiveInvoices(options);
        break;
      case 'shipment':
        result = await archiveShipments(options);
        break;
      case 'buyer':
        result = await archiveInactiveBuyers(body.inactiveDays || 365);
        break;
      default:
        return apiError('Invalid entity type', 400);
    }

    return apiSuccess(result);
  } catch (error) {
    console.error('Error archiving data:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to archive data',
      500
    );
  }
}
