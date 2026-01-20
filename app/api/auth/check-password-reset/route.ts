import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { requireAuth } from '@/lib/api-helpers';

/**
 * GET /api/auth/check-password-reset
 * Check if current user needs to reset their password
 */
export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const user = await db
      .select({
        passwordState: users.passwordState,
        passwordResetRequestedAt: users.passwordResetRequestedAt,
      })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    const passwordState = user[0].passwordState || 'SET';
    const needsReset = passwordState !== 'SET';

    // If reset is required, check if there's a valid token
    let resetToken = null;
    if (needsReset) {
      const tokens = await db
        .select()
        .from(verificationTokens)
        .where(
          and(
            eq(verificationTokens.identifier, context.userEmail),
            gt(verificationTokens.expires, new Date())
          )
        )
        .limit(1);
      
      if (tokens.length > 0) {
        resetToken = tokens[0].token;
      }
    }

    return apiSuccess({
      passwordResetRequired: needsReset,
      resetToken: resetToken,
      resetRequestedAt: user[0].passwordResetRequestedAt,
    });
  } catch (error) {
    console.error('Error checking password reset status:', error);
    return apiError('Failed to check password reset status', 500);
  }
}
