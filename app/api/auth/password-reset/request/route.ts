import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import { sendEmail } from '@/lib/email';
import { checkRateLimit } from '@/lib/rate-limit';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email) {
      return apiError('Email is required', 400);
    }

    const metadata = getRequestMetadata(request);
    const clientIp = metadata.ipAddress || 'unknown';

    // Rate limiting: Max 5 requests per hour per email/IP
    const emailRateLimit = checkRateLimit(`reset:email:${email}`, 5, 60 * 60 * 1000);
    const ipRateLimit = checkRateLimit(`reset:ip:${clientIp}`, 10, 60 * 60 * 1000);

    if (emailRateLimit.limited) {
      await createAuditLog({
        action: 'PASSWORD_RESET_REQUEST_RATE_LIMITED',
        entityType: 'user',
        entityId: email,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: { reason: 'email_rate_limit' },
      });
      return apiError('Too many reset requests. Please try again later.', 429);
    }

    if (ipRateLimit.limited) {
      await createAuditLog({
        action: 'PASSWORD_RESET_REQUEST_RATE_LIMITED',
        entityType: 'user',
        entityId: email,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: { reason: 'ip_rate_limit' },
      });
      return apiError('Too many reset requests. Please try again later.', 429);
    }

    // Find user
    const user = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (user.length === 0) {
      // Don't reveal if user exists for security
      // Still log the attempt for security monitoring
      await createAuditLog({
        action: 'PASSWORD_RESET_REQUEST',
        entityType: 'user',
        entityId: email,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: { userExists: false },
      });
      return apiSuccess({ message: 'If an account exists, a password reset link has been sent' });
    }

    const foundUser = user[0];

    // Check if account is active
    if (!foundUser.isActive) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_RESET_REQUEST_DENIED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: { reason: 'account_inactive' },
      });
      // Don't reveal account status
      return apiSuccess({ message: 'If an account exists, a password reset link has been sent' });
    }

    // Check if account is locked
    if (foundUser.accountLockedUntil && new Date(foundUser.accountLockedUntil) > new Date()) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_RESET_REQUEST_DENIED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: { reason: 'account_locked' },
      });
      return apiSuccess({ message: 'If an account exists, a password reset link has been sent' });
    }

    // Delete any existing reset tokens for this user
    await db
      .delete(verificationTokens)
      .where(eq(verificationTokens.identifier, email));

    // Generate reset token
    const token = createId();
    const expires = new Date();
    expires.setMinutes(expires.getMinutes() + 20); // Token expires in 20 minutes (enterprise standard)

    // Store token
    await db.insert(verificationTokens).values({
      identifier: email,
      token,
      expires,
    });

    // Update user's password reset requested timestamp and set state
    await db
      .update(users)
      .set({
        passwordState: 'RESET_REQUIRED',
        passwordResetRequestedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, foundUser.id));

    // Send email with reset link
    const resetUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/reset-password?token=${token}`;
    
    try {
      await sendEmail({
        to: email,
        subject: 'Reset Your Password - ERMT Platform',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 24px;">Password Reset Request</h1>
            </div>
            <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
              <p style="color: #374151; font-size: 16px; line-height: 1.6;">
                You requested to reset your password for your ERMT Platform account.
              </p>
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
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin: 20px 0; border-radius: 4px;">
                <p style="color: #92400e; font-size: 14px; margin: 0; font-weight: 600;">
                  ⏰ This link expires in 20 minutes.
                </p>
              </div>
              <div style="background: #fee2e2; border-left: 4px solid #ef4444; padding: 12px; margin: 20px 0; border-radius: 4px;">
                <p style="color: #991b1b; font-size: 14px; margin: 0;">
                  <strong>Security Notice:</strong> If you didn't request this password reset, please ignore this email. Your account remains secure.
                </p>
              </div>
            </div>
            <div style="text-align: center; margin-top: 20px; color: #9ca3af; font-size: 12px;">
              <p>This is an automated message from ERMT Platform.</p>
              <p>Do not reply to this email.</p>
            </div>
          </div>
        `,
        text: `Password Reset Request - ERMT Platform\n\nYou requested to reset your password. Click here to reset it:\n${resetUrl}\n\nThis link expires in 20 minutes.\n\nIf you didn't request this, please ignore this email. Your account remains secure.`,
      });
    } catch (error) {
      // Don't fail the request if email fails, just log it
      console.error('Error sending password reset email:', error);
    }

    // Audit log
    await createAuditLog({
      userId: foundUser.id,
      action: 'PASSWORD_RESET_REQUEST',
      entityType: 'user',
      entityId: foundUser.id,
      ipAddress: clientIp,
      userAgent: metadata.userAgent,
      metadata: {
        initiator: 'self-service',
        email: email,
      },
    });

    return apiSuccess({ message: 'If an account exists, a password reset link has been sent' });
  } catch (error) {
    console.error('Error requesting password reset:', error);
    return apiError('Failed to process password reset request', 500);
  }
}
