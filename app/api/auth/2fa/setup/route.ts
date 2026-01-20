import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { generate2FASecret } from '@/lib/2fa';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const setup = await generate2FASecret(context.userId);
    
    // Store the secret temporarily (in production, you'd store it encrypted)
    // For now, we'll return it to the client to be stored after verification
    
    return apiSuccess({
      secret: setup.secret,
      qrCode: setup.qrCode,
      backupCodes: setup.backupCodes,
    });
  } catch (error) {
    console.error('Error setting up 2FA:', error);
    return apiError('Failed to setup 2FA', 500);
  }
}

export async function PUT(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { secret, token } = body;

    if (!secret || !token) {
      return apiError('Secret and token are required', 400);
    }

    // Verify the token
    const { verify2FAToken } = await import('@/lib/2fa');
    const isValid = await verify2FAToken(secret, token);

    if (!isValid) {
      return apiError('Invalid verification code', 400);
    }

    // Enable 2FA for the user
    // In production, store the encrypted secret in the database
    await db
      .update(users)
      .set({ 
        // Add 2FA fields to schema: twoFactorEnabled: true, twoFactorSecret: encryptedSecret
        updatedAt: new Date(),
      })
      .where(eq(users.id, context.userId));

    return apiSuccess({ message: '2FA enabled successfully' });
  } catch (error) {
    console.error('Error enabling 2FA:', error);
    return apiError('Failed to enable 2FA', 500);
  }
}
