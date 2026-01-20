import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { db } from '@/lib/proxy';
import { users, verificationTokens } from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import { sendEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { action, token } = body;

    if (action === 'request') {
      // Generate verification token
      const user = await db
        .select()
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);

      if (user.length === 0) {
        return apiError('User not found', 404);
      }

      const verificationToken = createId();
      const expires = new Date();
      expires.setDate(expires.getDate() + 7); // Token expires in 7 days

      await db.insert(verificationTokens).values({
        identifier: user[0].email,
        token: verificationToken,
        expires,
      });

      // Send verification email
      const verifyUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/verify-email?token=${verificationToken}`;
      
      try {
        await sendEmail({
          to: user[0].email,
          subject: 'Verify Your Email Address',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2>Verify Your Email Address</h2>
              <p>Please verify your email address by clicking the link below:</p>
              <p><a href="${verifyUrl}" style="background-color: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Verify Email</a></p>
              <p>Or copy and paste this link into your browser:</p>
              <p style="word-break: break-all;">${verifyUrl}</p>
              <p><strong>This link expires in 7 days.</strong></p>
              <p>If you didn't create an account, please ignore this email.</p>
            </div>
          `,
          text: `Verify Your Email Address\n\nClick here to verify your email: ${verifyUrl}\n\nThis link expires in 7 days.\n\nIf you didn't create an account, please ignore this email.`,
        });
      } catch (error) {
        // Don't fail the request if email fails, just log it
        console.error('Error sending verification email:', error);
      }

      return apiSuccess({ message: 'Verification email sent' });
    }

    if (action === 'verify' && token) {
      // Verify token
      const now = new Date();
      const validToken = await db
        .select()
        .from(verificationTokens)
        .where(
          and(
            eq(verificationTokens.token, token),
            gt(verificationTokens.expires, now)
          )
        )
        .limit(1);

      if (validToken.length === 0) {
        return apiError('Invalid or expired verification token', 400);
      }

      // Find user by email
      const user = await db
        .select()
        .from(users)
        .where(eq(users.email, validToken[0].identifier))
        .limit(1);

      if (user.length === 0) {
        return apiError('User not found', 404);
      }

      // Verify email
      await db
        .update(users)
        .set({
          emailVerified: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, user[0].id));

      // Delete used token
      await db
        .delete(verificationTokens)
        .where(eq(verificationTokens.token, token));

      return apiSuccess({ message: 'Email verified successfully' });
    }

    return apiError('Invalid action', 400);
  } catch (error) {
    console.error('Error handling email verification:', error);
    return apiError('Failed to process email verification', 500);
  }
}
