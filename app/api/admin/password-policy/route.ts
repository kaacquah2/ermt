import { NextRequest } from 'next/server';
import { apiError, apiSuccess, requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { getPasswordPolicy, savePasswordPolicy } from '@/lib/password-policy-config';
import { parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';

/**
 * GET /api/admin/password-policy
 * Get current password policy configuration
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden: Only administrators can view password policy', 403);
  }

  try {
    const policy = await getPasswordPolicy();
    return apiSuccess(policy);
  } catch (error) {
    console.error('Error fetching password policy:', error);
    return apiError('Failed to fetch password policy', 500);
  }
}

/**
 * POST /api/admin/password-policy
 * Update password policy configuration
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden: Only administrators can update password policy', 403);
  }

  try {
    // Capture previous config (best-effort) for audit diffing
    const prev = await getPasswordPolicy();

    const body = await parseJsonBody<{
      minLength: number;
      requireUppercase: boolean;
      requireLowercase: boolean;
      requireNumber: boolean;
      requireSpecialChar: boolean;
      maxHistoryReuse: number;
      passwordExpiryDays?: number | null;
      roleOverrides?: Record<string, { passwordExpiryDays?: number | null }>;
    }>(request);

    if (!body) {
      return apiError('Invalid request body', 400);
    }

    // Validate policy
    if (body.minLength < 8 || body.minLength > 32) {
      return apiError('Minimum length must be between 8 and 32 characters', 400);
    }

    if (body.maxHistoryReuse < 0 || body.maxHistoryReuse > 20) {
      return apiError('Password history must be between 0 and 20', 400);
    }

    if (body.passwordExpiryDays !== null && body.passwordExpiryDays !== undefined) {
      if (body.passwordExpiryDays < 0 || body.passwordExpiryDays > 365) {
        return apiError('Password expiry must be between 0 and 365 days', 400);
      }
    }

    // Save policy
    await savePasswordPolicy(body, context.userId);

    const md = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'PASSWORD_POLICY_UPDATE',
      entityType: 'system_setting',
      entityId: 'password_policy',
      ipAddress: md.ipAddress,
      userAgent: md.userAgent,
      changes: trackChanges(
        {
          minLength: prev.minLength,
          requireUppercase: prev.requireUppercase,
          requireLowercase: prev.requireLowercase,
          requireNumber: prev.requireNumber,
          requireSpecialChar: prev.requireSpecialChar,
          maxHistoryReuse: prev.maxHistoryReuse,
          passwordExpiryDays: prev.passwordExpiryDays ?? null,
        } as any,
        {
          minLength: body.minLength,
          requireUppercase: body.requireUppercase,
          requireLowercase: body.requireLowercase,
          requireNumber: body.requireNumber,
          requireSpecialChar: body.requireSpecialChar,
          maxHistoryReuse: body.maxHistoryReuse,
          passwordExpiryDays: body.passwordExpiryDays ?? null,
        } as any
      ),
      metadata: {
        roleOverridesKeys: body.roleOverrides ? Object.keys(body.roleOverrides) : [],
      },
    });

    return apiSuccess({ message: 'Password policy updated successfully' });
  } catch (error) {
    console.error('Error updating password policy:', error);
    return apiError('Failed to update password policy', 500);
  }
}
