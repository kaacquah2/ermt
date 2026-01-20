import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users, notifications } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { sendEmail } from '@/lib/email';
import bcrypt from 'bcryptjs';
import { createId } from '@paralleldrive/cuid2';
import crypto from 'crypto';

/**
 * POST /api/user-requests/[id]/provision
 * IT Admin provisions the user account
 * 
 * SECURITY: Only IT admins or super-admins can provision accounts
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Check if user is System Admin or Super Admin
  const canProvision = 
    context.userRole === 'System Admin' ||
    context.userRole === 'Super Admin' ||
    hasPermission(context.userRole, 'manage-users');

  if (!canProvision) {
    return apiError('Forbidden: Only IT administrators can provision accounts', 403);
  }

  const { id } = await params;

  const body = await parseJsonBody<{
    approvalLimit?: string;
    managerId?: string;
  }>(request);

  try {
    // Get the request
    const [userRequest] = await db
      .select()
      .from(userRequests)
      .where(eq(userRequests.id, id))
      .limit(1);

    if (!userRequest) {
      return apiError('User request not found', 404);
    }

    // Check status - must be security_cleared or approved_by_manager (if no compliance needed)
    if (userRequest.status !== 'security_cleared' && userRequest.status !== 'approved_by_manager') {
      return apiError(`Cannot provision request with status: ${userRequest.status}`, 400);
    }

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, userRequest.email))
      .limit(1);

    if (existingUser.length > 0) {
      return apiError('User with this email already exists', 400);
    }

    // Generate temporary password
    const tempPassword = crypto.randomBytes(12).toString('base64').slice(0, 16);
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    // Generate activation token
    const activationToken = crypto.randomBytes(32).toString('hex');
    const activationTokenExpires = new Date();
    activationTokenExpires.setDate(activationTokenExpires.getDate() + 7); // 7 days expiry

    // Create user account
    const newUser = await db
      .insert(users)
      .values({
        email: userRequest.email,
        password: hashedPassword,
        name: userRequest.fullName,
        role: userRequest.requestedRole,
        department: userRequest.department,
        phone: userRequest.phone,
        approvalLimit: body?.approvalLimit || userRequest.approvalLimit,
        managerId: body?.managerId || userRequest.managerId,
        isActive: false, // User must activate first
        passwordState: 'FIRST_LOGIN', // User must set password on first login
      })
      .returning();

    const createdUser = Array.isArray(newUser) ? newUser[0] : (newUser as any)[0];

    if (!createdUser) {
      return apiError('Failed to create user account', 500);
    }

    // Update request
    const result = await db
      .update(userRequests)
      .set({
        status: 'provisioned' as any,
        provisionedBy: context.userId,
        provisionedAt: new Date(),
        userId: createdUser.id,
        activationToken,
        activationTokenExpires,
        updatedAt: new Date(),
      })
      .where(eq(userRequests.id, id))
      .returning();

    const updatedRequest = Array.isArray(result) ? result[0] : (result as any)[0];

    // Get initiator info
    const [initiator] = await db
      .select()
      .from(users)
      .where(eq(users.id, userRequest.initiatedBy))
      .limit(1);

    // Create activation link
    const activationLink = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/auth/activate?token=${activationToken}`;

    // Create notification for initiator
    if (initiator) {
      await db.insert(notifications).values({
        userId: userRequest.initiatedBy,
        type: 'success',
        title: 'User Account Provisioned',
        message: `User account for ${userRequest.fullName} has been provisioned. Activation email sent.`,
        link: `/admin/user-requests/${id}`,
        entityType: 'user_request',
        entityId: id,
      });
    }

    // Send activation email to new user
    await sendEmail({
      to: userRequest.email,
      subject: 'Welcome! Activate Your Account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome to the Export Trade Platform!</h2>
          <p>Your account has been created. Please activate your account using the link below.</p>
          <p><strong>Your temporary password:</strong> <code>${tempPassword}</code></p>
          <p><strong>Important:</strong> You must change this password after first login.</p>
          <p style="margin: 30px 0;">
            <a href="${activationLink}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
              Activate Account
            </a>
          </p>
          <p>Or copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${activationLink}</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            This link will expire in 7 days. If you did not request this account, please contact your system administrator.
          </p>
        </div>
      `,
    });

    // Send notification email to initiator
    if (initiator?.email) {
      await sendEmail({
        to: initiator.email,
        subject: `User Account Provisioned - ${userRequest.requestNumber}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>User Account Provisioned</h2>
            <p>The user account for <strong>${userRequest.fullName}</strong> (${userRequest.email}) has been successfully provisioned.</p>
            <p>An activation email has been sent to the user.</p>
            <p><a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/admin/user-requests/${id}">View Request</a></p>
          </div>
        `,
      });
    }

    // Create audit log
    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'provision',
      entityType: 'user_request',
      entityId: id,
      metadata: {
        requestNumber: userRequest.requestNumber,
        userId: createdUser.id,
        email: userRequest.email,
      },
      ...metadata,
    });

    // Don't return activation token or password in response
    const { activationToken: _, ...safeRequest } = updatedRequest;

    return apiSuccess({
      ...safeRequest,
      user: {
        id: createdUser.id,
        email: createdUser.email,
        name: createdUser.name,
        role: createdUser.role,
      },
    });
  } catch (error) {
    console.error('Error provisioning user account:', error);
    return apiError('Failed to provision user account', 500);
  }
}
