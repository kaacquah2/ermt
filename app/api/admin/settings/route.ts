import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { systemSettings } from '@/lib/db/schema';
import { apiError, apiSuccess, parseJsonBody, requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { eq } from 'drizzle-orm';

/**
 * GET /api/admin/settings
 * Get system settings by category
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden: Only administrators can view system settings', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');

    let query = db.select().from(systemSettings);
    if (category) {
      query = query.where(eq(systemSettings.category, category)) as any;
    }

    const settings = await query;

    // Convert array to object for easier access (backwards compatible response shape)
    const settingsObj: Record<string, any> = {};
    settings.forEach((setting) => {
      settingsObj[setting.key] = setting.value;
    });

    return apiSuccess(settingsObj);
  } catch (error) {
    console.error('Error fetching settings:', error);
    return apiError('Failed to fetch settings', 500);
  }
}

/**
 * POST /api/admin/settings
 * Create or update system settings
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden: Only administrators can update system settings', 403);
  }

  const body = await parseJsonBody<{
    key: string;
    value: any;
    category: string;
    description?: string;
  }>(request);

  if (!body) return apiError('Invalid request body', 400);
  const { key, value, category, description } = body;

  if (!key || !category) {
    return apiError('Key and category are required', 400);
  }

  try {
    const [existing] = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);

    if (existing) {
      const changes = trackChanges(
        {
          value: existing.value,
          category: existing.category,
          description: existing.description,
        } as any,
        { value, category, description } as any
      );

      const [updated] = await db
        .update(systemSettings)
        .set({
          value,
          category,
          description,
          updatedBy: context.userId,
          updatedAt: new Date(),
        })
        .where(eq(systemSettings.key, key))
        .returning();

      const md = getRequestMetadata(request);
      await createAuditLog({
        userId: context.userId,
        action: 'SYSTEM_SETTING_UPDATE',
        entityType: 'system_setting',
        entityId: updated?.id || existing.id,
        changes,
        ipAddress: md.ipAddress,
        userAgent: md.userAgent,
        metadata: { key },
      });

      return apiSuccess(updated);
    }

    const [created] = await db
      .insert(systemSettings)
      .values({
        key,
        value,
        category,
        description,
        updatedBy: context.userId,
      })
      .returning();

    const md = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'SYSTEM_SETTING_CREATE',
      entityType: 'system_setting',
      entityId: created?.id || key,
      ipAddress: md.ipAddress,
      userAgent: md.userAgent,
      metadata: { key, category },
    });

    return apiSuccess(created, 201);
  } catch (error) {
    console.error('Error saving settings:', error);
    return apiError('Failed to save settings', 500);
  }
}
