import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { companies } from '@/lib/db/schema';
import { apiError, apiSuccess, parseJsonBody, requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

/**
 * GET /api/companies
 * List all companies
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden', 403);
  }

  try {
    const allCompanies = await db.select().from(companies).orderBy(companies.name);
    return apiSuccess(allCompanies);
  } catch (error) {
    console.error('Error fetching companies:', error);
    return apiError('Failed to fetch companies', 500);
  }
}

/**
 * POST /api/companies
 * Create a new company
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'manage-settings')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<{
    name: string;
    registrationNumber?: string;
    taxId?: string;
    address?: string;
    city?: string;
    country?: string;
    phone?: string;
    email?: string;
    website?: string;
    notes?: string;
  }>(request);

  if (!body) return apiError('Invalid request body', 400);
  const { name, registrationNumber, taxId, address, city, country, phone, email, website, notes } = body;

  if (!name) return apiError('Company name is required', 400);

  try {
    const [newCompany] = await db
      .insert(companies)
      .values({
        name,
        registrationNumber,
        taxId,
        address,
        city,
        country: country || 'Ghana',
        phone,
        email,
        website,
        notes,
        status: 'active',
      })
      .returning();

    const md = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'COMPANY_CREATE',
      entityType: 'company',
      entityId: newCompany?.id || name,
      ipAddress: md.ipAddress,
      userAgent: md.userAgent,
      metadata: { registrationNumber },
    });

    return apiSuccess(newCompany, 201);
  } catch (error: any) {
    console.error('Error creating company:', error);
    if (error?.message?.includes('unique')) {
      return apiError('Company with this registration number already exists', 400);
    }
    return apiError('Failed to create company', 500);
  }
}
