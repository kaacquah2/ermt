import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { detectDuplicateBuyers, detectDuplicateProducers, checkForDuplicate } from '@/lib/data-management/duplicate-detection';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-buyers') && !hasPermission(context.userRole, 'view-producers')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get('entityType'); // 'buyer' | 'producer'
    const email = searchParams.get('email');
    const name = searchParams.get('name');
    const phone = searchParams.get('phone');

    if (!entityType) {
      return apiError('entityType is required', 400);
    }

    let duplicates;

    if (entityType === 'buyer') {
      duplicates = await detectDuplicateBuyers(email || undefined, name || undefined, phone || undefined);
    } else if (entityType === 'producer') {
      duplicates = await detectDuplicateProducers(email || undefined, name || undefined, phone || undefined);
    } else {
      return apiError('Invalid entity type. Use "buyer" or "producer"', 400);
    }

    return apiSuccess({
      duplicates,
      totalChecked: duplicates.length,
      exactMatches: duplicates.filter(d => d.confidence === 1).length,
      potentialMatches: duplicates.filter(d => d.confidence < 1 && d.confidence >= 0.7).length,
    });
  } catch (error) {
    console.error('Error detecting duplicates:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to detect duplicates',
      500
    );
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-buyer') && !hasPermission(context.userRole, 'create-producer')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await request.json();
    const { entityType, data } = body;

    if (!entityType || !data) {
      return apiError('entityType and data are required', 400);
    }

    const duplicate = await checkForDuplicate(
      entityType as 'buyer' | 'producer',
      data
    );

    return apiSuccess({
      isDuplicate: duplicate !== null,
      match: duplicate,
    });
  } catch (error) {
    console.error('Error checking for duplicate:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to check for duplicate',
      500
    );
  }
}
