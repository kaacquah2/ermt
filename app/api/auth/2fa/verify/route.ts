import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { verify2FAToken } from '@/lib/2fa';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, token } = body;

    if (!email || !password || !token) {
      return apiError('Email, password, and token are required', 400);
    }

    // First verify credentials
    const user = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (user.length === 0) {
      return apiError('Invalid credentials', 401);
    }

    // Check if 2FA is enabled (in production, check twoFactorEnabled field)
    // For now, we'll assume it's enabled if a secret exists
    
    // Verify 2FA token
    // In production, retrieve the secret from the database
    // const secret = decrypt(user[0].twoFactorSecret);
    // For now, this is a placeholder - you'd need to store the secret
    
    // This is a simplified version - in production, you'd:
    // 1. Verify password first
    // 2. Check if 2FA is enabled
    // 3. Retrieve and decrypt the secret
    // 4. Verify the token
    
    return apiError('2FA verification not fully implemented - requires secret storage', 501);
  } catch (error) {
    console.error('Error verifying 2FA:', error);
    return apiError('Failed to verify 2FA', 500);
  }
}
