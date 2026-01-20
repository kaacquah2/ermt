import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users, verificationTokens, passwordHistory } from '@/lib/db/schema';
import { eq, and, gt, desc } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { validatePasswordPolicy, checkPasswordHistory } from '@/lib/password-policy';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { getPasswordPolicy, getPasswordExpiryDate } from '@/lib/password-policy-config';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, newPassword } = body;

    if (!token || !newPassword) {
      return apiError('Token and new password are required', 400);
    }

    const metadata = getRequestMetadata(request);
    const clientIp = metadata.ipAddress || 'unknown';

    // Get password policy for user's role (will be determined after finding user)
    // For now, validate with default policy
    const policyResult = await validatePasswordPolicy(newPassword);
    if (!policyResult.isValid) {
      await createAuditLog({
        action: 'PASSWORD_RESET_FAILED',
        entityType: 'user',
        entityId: 'unknown',
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'policy_validation_failed',
          errors: policyResult.errors,
        },
      });
      return apiError(`Password does not meet requirements: ${policyResult.errors.join(', ')}`, 400);
    }

    // Find valid token
    const now = new Date();
    const resetToken = await db
      .select()
      .from(verificationTokens)
      .where(
        and(
          eq(verificationTokens.token, token),
          gt(verificationTokens.expires, now)
        )
      )
      .limit(1);

    if (resetToken.length === 0) {
      await createAuditLog({
        action: 'PASSWORD_RESET_FAILED',
        entityType: 'user',
        entityId: 'unknown',
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'invalid_or_expired_token',
        },
      });
      return apiError('Invalid or expired reset token', 400);
    }

    // Find user by email
    const user = await db
      .select()
      .from(users)
      .where(eq(users.email, resetToken[0].identifier))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    const foundUser = user[0];

    // Get password policy for user's role
    const policy = await getPasswordPolicy(foundUser.role);
    
    // Re-validate with role-specific policy
    const rolePolicyResult = await validatePasswordPolicy(newPassword, [], undefined, foundUser.role);
    if (!rolePolicyResult.isValid) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_RESET_FAILED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'policy_validation_failed',
          errors: rolePolicyResult.errors,
        },
      });
      return apiError(`Password does not meet requirements: ${rolePolicyResult.errors.join(', ')}`, 400);
    }

    // Check if account is active
    if (!foundUser.isActive) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_RESET_FAILED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'account_inactive',
        },
      });
      return apiError('Account is not active', 403);
    }

    // Get password history (last N passwords based on policy)
    const history = await db
      .select()
      .from(passwordHistory)
      .where(eq(passwordHistory.userId, foundUser.id))
      .orderBy(desc(passwordHistory.createdAt))
      .limit(policy.maxHistoryReuse);

    const previousHashes = history.map(h => h.passwordHash);

    // Check if new password matches any previous password
    const isInHistory = await checkPasswordHistory(
      newPassword,
      previousHashes,
      async (pwd: string, hash: string) => bcrypt.compare(pwd, hash)
    );

    if (isInHistory) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_RESET_FAILED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'password_in_history',
        },
      });
      return apiError(`Password cannot be one of your last ${policy.maxHistoryReuse} passwords`, 400);
    }

    // Calculate password expiry date based on role
    const passwordExpiresAt = await getPasswordExpiryDate(foundUser.role);

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12); // Increased rounds for better security

    // Start transaction: Update password, add to history, clear reset flag
    await db.transaction(async (tx) => {
      // Save current password to history before updating
      await tx.insert(passwordHistory).values({
        userId: foundUser.id,
        passwordHash: foundUser.password, // Current password hash
      });

      // Update user password
      await tx
        .update(users)
        .set({
          password: hashedPassword,
          passwordResetRequired: false, // Clear reset required flag
          passwordResetRequestedAt: null,
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0, // Reset failed attempts on successful password reset
          accountLockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, foundUser.id));

      // Delete used token
      await tx
        .delete(verificationTokens)
        .where(eq(verificationTokens.token, token));

      // Clean up old password history (keep only last N based on policy)
      const allHistory = await tx
        .select()
        .from(passwordHistory)
        .where(eq(passwordHistory.userId, foundUser.id))
        .orderBy(desc(passwordHistory.createdAt));

      if (allHistory.length > policy.maxHistoryReuse) {
        const toDelete = allHistory.slice(policy.maxHistoryReuse);
        for (const entry of toDelete) {
          await tx
            .delete(passwordHistory)
            .where(eq(passwordHistory.id, entry.id));
        }
      }
    });

    // Audit log successful reset
    await createAuditLog({
      userId: foundUser.id,
      action: 'PASSWORD_RESET',
      entityType: 'user',
      entityId: foundUser.id,
      ipAddress: clientIp,
      userAgent: metadata.userAgent,
      metadata: {
        initiator: 'self-service',
        strength: policyResult.strength,
      },
    });

    return apiSuccess({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Error resetting password:', error);
    return apiError('Failed to reset password', 500);
  }
}
