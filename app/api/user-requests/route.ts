import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users } from '@/lib/db/schema';
import { eq, and, or, desc } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { createId } from '@paralleldrive/cuid2';
import { isUserRole } from '@/lib/roles';
import type { NewUserRequest } from '@/lib/db/schema';

/**
 * User Requests API
 * 
 * Enterprise user onboarding workflow:
 * 1. HR initiates request
 * 2. Manager approves
 * 3. Compliance reviews (if needed)
 * 4. IT provisions account
 * 5. User activates account
 */

/**
 * GET /api/user-requests
 * List user requests based on role and permissions
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const role = searchParams.get('role'); // Filter by requester role
    const myRequests = searchParams.get('myRequests') === 'true';

    // Build query with joins to get related user info
    let query = db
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
        rejectedBy: userRequests.rejectedBy,
        rejectedAt: userRequests.rejectedAt,
        rejectionReason: userRequests.rejectionReason,
        createdAt: userRequests.createdAt,
        updatedAt: userRequests.updatedAt,
        // Include initiator name
        initiatorName: users.name,
      })
      .from(userRequests)
      .leftJoin(users, eq(userRequests.initiatedBy, users.id));

    const conditions = [];

    // Filter by status
    if (status) {
      conditions.push(eq(userRequests.status, status as any));
    }

    // Role-based filtering
    if (context.userRole === 'Super Admin' || context.userRole === 'System Admin') {
      // Admins see all requests
    } else if (hasPermission(context.userRole, 'manage-users')) {
      // HR can see requests they initiated or need their approval
      if (myRequests) {
        conditions.push(eq(userRequests.initiatedBy, context.userId));
      }
    } else {
      // Managers see requests where they are the manager
      conditions.push(eq(userRequests.managerId, context.userId));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const allRequests = await query.orderBy(desc(userRequests.createdAt));

    return apiSuccess(allRequests);
  } catch (error) {
    console.error('Error fetching user requests:', error);
    return apiError('Failed to fetch user requests', 500);
  }
}

/**
 * POST /api/user-requests
 * HR initiates a new user request
 * 
 * SECURITY: Only HR officers (or users with appropriate permissions) can initiate requests
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Check if user has permission to initiate requests
  // HR officers, Super Admin, and System Admin can initiate
  const canInitiate = 
    hasPermission(context.userRole, 'manage-users') ||
    context.userRole === 'Super Admin' ||
    context.userRole === 'System Admin';

  if (!canInitiate) {
    return apiError('Forbidden: Only HR officers can initiate user requests', 403);
  }

  const body = await parseJsonBody<{
    fullName: string;
    staffId?: string;
    email: string;
    department?: string;
    jobTitle: string;
    employmentType?: string;
    startDate?: string;
    phone?: string;
    requestedRole: string;
    approvalLimit?: string;
    managerId?: string;
  }>(request);

  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.fullName || !body.email || !body.jobTitle || !body.requestedRole) {
    return apiError('Missing required fields: fullName, email, jobTitle, requestedRole', 400);
  }

  if (!isUserRole(body.requestedRole)) {
    return apiError('Invalid requestedRole', 400);
  }

  // Check if email already exists in users table
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.email, body.email))
    .limit(1);

  if (existingUser.length > 0) {
    return apiError('User with this email already exists', 400);
  }

  // Check if there's already a pending request for this email
  const existingRequest = await db
    .select()
    .from(userRequests)
    .where(
      and(
        eq(userRequests.email, body.email),
        or(
          eq(userRequests.status, 'pending_approval'),
          eq(userRequests.status, 'approved_by_manager'),
          eq(userRequests.status, 'security_cleared')
        )
      )
    )
    .limit(1);

  if (existingRequest.length > 0) {
    return apiError('A pending request already exists for this email', 400);
  }

  try {
    // Generate request number
    const requestNumber = `UR-${Date.now()}-${createId().slice(0, 6).toUpperCase()}`;

    // Determine if compliance review is required
    const requiresComplianceReview = 
      body.requestedRole === 'Finance Officer' ||
      body.requestedRole === 'Finance Manager' ||
      body.requestedRole === 'Compliance Officer' ||
      body.requestedRole === 'Compliance Manager' ||
      body.requestedRole === 'Super Admin' ||
      body.requestedRole === 'System Admin' ||
      body.requestedRole === 'Auditor (Read-only)';

    const newRequest: NewUserRequest = {
      requestNumber,
      fullName: body.fullName,
      staffId: body.staffId,
      email: body.email,
      department: body.department as any,
      jobTitle: body.jobTitle,
      employmentType: body.employmentType,
      startDate: body.startDate ? new Date(body.startDate) : undefined,
      phone: body.phone,
      status: 'pending_approval',
      requestedRole: body.requestedRole as any,
      approvalLimit: body.approvalLimit,
      initiatedBy: context.userId,
      managerId: body.managerId,
      requiresComplianceReview,
    };

    const result = await db
      .insert(userRequests)
      .values(newRequest)
      .returning();

    const createdRequest = Array.isArray(result) ? result[0] : (result as any)[0];

    if (!createdRequest) {
      return apiError('Failed to create user request', 500);
    }

    // Create audit log
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'user_request',
      entityId: createdRequest.id,
      metadata: {
        requestNumber: createdRequest.requestNumber,
        email: createdRequest.email,
        requestedRole: createdRequest.requestedRole,
      },
      ...metadata,
    });

    return apiSuccess(createdRequest, 201);
  } catch (error) {
    console.error('Error creating user request:', error);
    return apiError('Failed to create user request', 500);
  }
}
