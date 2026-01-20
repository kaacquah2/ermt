import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { sendEmail } from '@/lib/email';
import { createId } from '@paralleldrive/cuid2';
import { verificationTokens } from '@/lib/db/schema';

/**
 * POST /api/users/[id]/force-password-reset
 * Admin endpoint to force a user to reset their password
 * 
 * SECURITY: Only administrators with 'manage-users' permission can force password resets.
 * The user will receive an email and must reset their password on next login.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Only users with 'manage-users' permission can force password resets
  if (!hasPermission(context.userRole, 'manage-users')) {
    return apiError('Forbidden: Only administrators can force password resets', 403);
  }

  try {
    const body = await request.json();
    const reason = body.reason || 'Administrative action';

    const metadata = getRequestMetadata(request);
    const { id } = await params;

    // Find target user
    const targetUser = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (targetUser.length === 0) {
      return apiError('User not found', 404);
    }

    const user = targetUser[0];

    // Check if user is active
    if (!user.isActive) {
      return apiError('Cannot force password reset for inactive user', 400);
    }

    // Delete any existing reset tokens for this user
    await db
      .delete(verificationTokens)
      .where(eq(verificationTokens.identifier, user.email));

    // Generate reset token
    const token = createId();
    const expires = new Date();
    expires.setHours(expires.getHours() + 24); // Token expires in 24 hours for admin-forced resets

    // Store token
    await db.insert(verificationTokens).values({
      identifier: user.email,
      token,
      expires,
    });

    // Mark user as requiring password reset and invalidate sessions
    await db
      .update(users)
      .set({
        passwordState: 'RESET_REQUIRED',
        passwordResetRequestedAt: new Date(),
        failedLoginAttempts: 0, // Reset failed attempts
        accountLockedUntil: null, // Unlock account if locked
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    // Send email notification
    const resetUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/reset-password?token=${token}`;
    
    try {
      await sendEmail({
        to: user.email,
        subject: 'Password Reset Required - ERMT Platform',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 24px;">Password Reset Required</h1>
            </div>
            <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
              <p style="color: #374151; font-size: 16px; line-height: 1.6;">
                Hello ${user.name || 'User'},
              </p>
              <p style="color: #374151; font-size: 16px; line-height: 1.6;">
                Your password must be reset before you can access your ERMT Platform account. This action was initiated by an administrator.
              </p>
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; border-radius: 4px;">
                <p style="color: #92400e; font-size: 14px; margin: 0;">
                  <strong>Action Required:</strong> You must reset your password before your next login attempt.
                </p>
              </div>
              <p style="color: #374151; font-size: 16px; line-height: 1.6;">
                Click the button below to reset your password:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetUrl}" style="background-color: #3b82f6; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 600; font-size: 16px;">
                  Reset Password
                </a>
              </div>
              <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
                Or copy and paste this link into your browser:
              </p>
              <p style="color: #3b82f6; font-size: 12px; word-break: break-all; background: #f3f4f6; padding: 10px; border-radius: 4px;">
                ${resetUrl}
              </p>
              <div style="background: #fee2e2; border-left: 4px solid #ef4444; padding: 12px; margin: 20px 0; border-radius: 4px;">
                <p style="color: #991b1b; font-size: 14px; margin: 0;">
                  <strong>Security Notice:</strong> This link expires in 24 hours. If you did not request this, please contact your system administrator immediately.
                </p>
              </div>
            </div>
            <div style="text-align: center; margin-top: 20px; color: #9ca3af; font-size: 12px;">
              <p>This is an automated message from ERMT Platform.</p>
              <p>Do not reply to this email.</p>
            </div>
          </div>
        `,
        text: `Password Reset Required - ERMT Platform\n\nYour password must be reset before you can access your account. This action was initiated by an administrator.\n\nClick here to reset your password: ${resetUrl}\n\nThis link expires in 24 hours.\n\nIf you did not request this, please contact your system administrator immediately.`,
      });
    } catch (error) {
      console.error('Error sending password reset email:', error);
      // Don't fail the request if email fails
    }

    // Audit log
    await createAuditLog({
      userId: context.userId,
      action: 'FORCE_PASSWORD_RESET',
      entityType: 'user',
      entityId: user.id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        targetUserId: user.id,
        targetUserEmail: user.email,
        reason: reason,
        initiator: 'admin',
        adminId: context.userId,
      },
    });

    return apiSuccess({
      message: 'Password reset has been forced. User will receive an email notification.',
      userId: user.id,
    });
  } catch (error) {
    console.error('Error forcing password reset:', error);
    return apiError('Failed to force password reset', 500);
  }
}
