import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users, passwordHistory } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { validatePasswordPolicy, checkPasswordHistory } from '@/lib/password-policy';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import { requireAuth } from '@/lib/api-helpers';
import { getPasswordPolicy, getPasswordExpiryDate } from '@/lib/password-policy-config';

/**
 * POST /api/auth/set-password
 * Unified endpoint for setting password (first login, expired, or forced reset)
 * User must be authenticated (via session) and have password_state requiring password change
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { newPassword } = body;

    if (!newPassword) {
      return apiError('New password is required', 400);
    }

    const metadata = getRequestMetadata(request);
    const clientIp = metadata.ipAddress || 'unknown';

    // Get current user
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    const foundUser = user[0];

    // Verify user is in a state that requires password change
    const validStates = ['FIRST_LOGIN', 'RESET_REQUIRED', 'EXPIRED'];
    if (!foundUser.passwordState || !validStates.includes(foundUser.passwordState)) {
      return apiError('Password change is not required at this time', 400);
    }

    // Get password policy for user's role
    const policy = await getPasswordPolicy(foundUser.role);
    
    // Validate password against policy
    const policyResult = await validatePasswordPolicy(newPassword, [], undefined, foundUser.role);
    if (!policyResult.isValid) {
      await createAuditLog({
        userId: foundUser.id,
        action: 'PASSWORD_SET_FAILED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'policy_validation_failed',
          errors: policyResult.errors,
          passwordState: foundUser.passwordState,
        },
      });
      return apiError(`Password does not meet requirements: ${policyResult.errors.join(', ')}`, 400);
    }

    // Get password history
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
        action: 'PASSWORD_SET_FAILED',
        entityType: 'user',
        entityId: foundUser.id,
        ipAddress: clientIp,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'password_in_history',
          passwordState: foundUser.passwordState,
        },
      });
      return apiError(`Password cannot be one of your last ${policy.maxHistoryReuse} passwords`, 400);
    }

    // Calculate password expiry date
    const passwordExpiresAt = await getPasswordExpiryDate(foundUser.role);

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update password in transaction
    await db.transaction(async (tx) => {
      // Save current password to history (if it exists and is not the default)
      if (foundUser.password && foundUser.passwordState !== 'FIRST_LOGIN') {
        await tx.insert(passwordHistory).values({
          userId: foundUser.id,
          passwordHash: foundUser.password,
        });
      }

      // Update user password and state
      await tx
        .update(users)
        .set({
          password: hashedPassword,
          passwordState: 'SET',
          passwordChangedAt: new Date(),
          passwordExpiresAt: passwordExpiresAt,
          failedLoginAttempts: 0,
          accountLockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, foundUser.id));

      // Clean up old password history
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

    // Determine audit action based on password state
    const auditAction = foundUser.passwordState === 'FIRST_LOGIN' 
      ? 'PASSWORD_SET' 
      : foundUser.passwordState === 'EXPIRED'
      ? 'PASSWORD_EXPIRED_CHANGE'
      : 'PASSWORD_RESET';

    // Audit log
    await createAuditLog({
      userId: foundUser.id,
      action: auditAction,
      entityType: 'user',
      entityId: foundUser.id,
      ipAddress: clientIp,
      userAgent: metadata.userAgent,
      metadata: {
        initiator: foundUser.passwordState === 'FIRST_LOGIN' ? 'first-login' : 'self-service',
        strength: policyResult.strength,
        previousState: foundUser.passwordState,
      },
    });

    return apiSuccess({ 
      message: 'Password set successfully',
      passwordState: 'SET',
    });
  } catch (error) {
    console.error('Error setting password:', error);
    return apiError('Failed to set password', 500);
  }
}
