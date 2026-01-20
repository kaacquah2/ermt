import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { createAndSendOTP } from '@/lib/otp-manager';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * PUT /api/auth/resend-device-otp
 * Resend OTP for device verification
 */
export async function PUT(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    // Get user email
    const user = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    // Generate and send new OTP via Gmail
    const { code, expiresAt } = await createAndSendOTP(
      context.userId,
      user[0].email,
      'device_verification'
    );

    return apiSuccess({
      message: 'OTP sent successfully to your email',
      expiresAt,
    });
  } catch (error) {
    console.error('Error resending OTP:', error);
    return apiError('Failed to resend OTP', 500);
  }
}
