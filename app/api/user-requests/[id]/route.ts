import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';

/**
 * User Request Detail API
 * 
 * Get, update individual user requests
 */

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  const { id } = await params;

  try {
    const [request] = await db
      .select({
        id: userRequests.id,
        requestNumber: userRequests.requestNumber,
        fullName: userRequests.fullName,
        staffId: userRequests.staffId,
        email: userRequests.email,
        department: userRequests.department,
        jobTitle: userRequests.jobTitle,
        employmentType: userRequests.employmentType,
        startDate: userRequests.startDate,
        phone: userRequests.phone,
        status: userRequests.status,
        requestedRole: userRequests.requestedRole,
        approvalLimit: userRequests.approvalLimit,
        initiatedBy: userRequests.initiatedBy,
        initiatedAt: userRequests.initiatedAt,
        managerId: userRequests.managerId,
        managerApprovedAt: userRequests.managerApprovedAt,
        managerComments: userRequests.managerComments,
        complianceReviewedBy: userRequests.complianceReviewedBy,
        complianceReviewedAt: userRequests.complianceReviewedAt,
        complianceComments: userRequests.complianceComments,
        requiresComplianceReview: userRequests.requiresComplianceReview,
        provisionedBy: userRequests.provisionedBy,
        provisionedAt: userRequests.provisionedAt,
        userId: userRequests.userId,
        activationToken: userRequests.activationToken,
        rejectedBy: userRequests.rejectedBy,
        rejectedAt: userRequests.rejectedAt,
        rejectionReason: userRequests.rejectionReason,
        createdAt: userRequests.createdAt,
        updatedAt: userRequests.updatedAt,
        initiatorName: users.name,
      })
      .from(userRequests)
      .leftJoin(users, eq(userRequests.initiatedBy, users.id))
      .where(eq(userRequests.id, id))
      .limit(1);

    if (!request) {
      return apiError('User request not found', 404);
    }

    // Check permissions - user can view if they initiated it, are the manager, or have admin access
    const canView = 
      request.initiatedBy === context.userId ||
      request.managerId === context.userId ||
      hasPermission(context.userRole, 'manage-users') ||
      context.userRole === 'Super Admin';

    if (!canView) {
      return apiError('Forbidden', 403);
    }

    // Don't return activation token in GET request
    const { activationToken, ...safeRequest } = request;

    return apiSuccess(safeRequest);
  } catch (error) {
    console.error('Error fetching user request:', error);
    return apiError('Failed to fetch user request', 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only admins or the initiator can update requests
  if (!hasPermission(context.userRole, 'manage-users') && context.userRole !== 'Super Admin') {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Partial<{
    fullName: string;
    staffId: string;
    email: string;
    department: string;
    jobTitle: string;
    employmentType: string;
    startDate: string;
    phone: string;
    requestedRole: string;
    approvalLimit: string;
    managerId: string;
  }>>(request);

  if (!body) {
    return apiError('Invalid request body', 400);
  }

  const { id } = await params;

  try {
    // Get existing request
    const [existingRequest] = await db
      .select()
      .from(userRequests)
      .where(eq(userRequests.id, id))
      .limit(1);

    if (!existingRequest) {
      return apiError('User request not found', 404);
    }

    // Don't allow updates if already provisioned or active
    if (existingRequest.status === 'provisioned' || existingRequest.status === 'active') {
      return apiError('Cannot update request that has already been provisioned', 400);
    }

    // Build update object
    const updates: any = {
      updatedAt: new Date(),
    };

    if (body.fullName !== undefined) updates.fullName = body.fullName;
    if (body.staffId !== undefined) updates.staffId = body.staffId;
    if (body.email !== undefined) updates.email = body.email;
    if (body.department !== undefined) updates.department = body.department as any;
    if (body.jobTitle !== undefined) updates.jobTitle = body.jobTitle;
    if (body.employmentType !== undefined) updates.employmentType = body.employmentType;
    if (body.startDate !== undefined) updates.startDate = new Date(body.startDate);
    if (body.phone !== undefined) updates.phone = body.phone;
    if (body.requestedRole !== undefined) updates.requestedRole = body.requestedRole as any;
    if (body.approvalLimit !== undefined) updates.approvalLimit = body.approvalLimit;
    if (body.managerId !== undefined) updates.managerId = body.managerId;

    const result = await db
      .update(userRequests)
      .set(updates)
      .where(eq(userRequests.id, id))
      .returning();

    const updatedRequest = Array.isArray(result) ? result[0] : (result as any)[0];

    // Create audit log
    const changes = trackChanges(existingRequest, updates);
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'update',
      entityType: 'user_request',
      entityId: id,
      changes,
      ...metadata,
    });

    return apiSuccess(updatedRequest);
  } catch (error) {
    console.error('Error updating user request:', error);
    return apiError('Failed to update user request', 500);
  }
}
