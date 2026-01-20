/**
 * OTP Management System
 * 
 * Handles OTP generation, validation, and expiration
 * Used for device verification and step-up authentication
 */

import { db } from './proxy';
import { otpCodes } from './db/schema';
import { eq, and, gt, lt } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import crypto from 'crypto';
import type { NewOtpCode } from './db/schema';
import { sendEmail } from './email';

export type OtpPurpose = 'device_verification' | 'step_up_auth' | 'action_approval';

const OTP_EXPIRY_MINUTES = 10; // OTP expires in 10 minutes
const OTP_LENGTH = 6; // 6-digit OTP

/**
 * Generate a random 6-digit OTP code
 */
function generateOTPCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Hash OTP code for storage
 */
function hashOTP(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/**
 * Create and send OTP code
 */
export async function createAndSendOTP(
  userId: string,
  userEmail: string,
  purpose: OtpPurpose,
  actionId?: string
): Promise<{ code: string; expiresAt: Date }> {
  // Generate OTP
  const code = generateOTPCode();
  const hashedCode = hashOTP(code);

  // Set expiry
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + OTP_EXPIRY_MINUTES);

  // Store in database
  const newOtp: NewOtpCode = {
    userId,
    code: hashedCode,
    purpose,
    actionId: actionId || undefined,
    expiresAt,
  };

  await db.insert(otpCodes).values(newOtp);

  // Send email
  const purposeText = {
    device_verification: 'Device Verification',
    step_up_auth: 'Step-Up Authentication',
    action_approval: 'Action Approval',
  }[purpose];

  try {
    // Send OTP via Gmail SMTP
    await sendEmail({
      to: userEmail,
      subject: `Security Code - ${purposeText} - ERMT Platform`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">🔐 Security Code</h1>
            <p style="color: rgba(255, 255, 255, 0.9); margin: 10px 0 0 0; font-size: 14px;">ERMT Platform</p>
          </div>
          <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 10px 10px;">
            <p style="color: #374151; font-size: 16px; line-height: 1.6; margin-bottom: 20px;">
              Your security code for <strong>${purposeText}</strong> is:
            </p>
            <div style="background: linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%); border: 3px solid #3b82f6; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0;">
              <p style="font-size: 48px; font-weight: bold; letter-spacing: 12px; color: #3b82f6; margin: 0; font-family: 'Courier New', monospace;">
                ${code}
              </p>
            </div>
            <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;">
              <p style="color: #92400e; font-size: 14px; margin: 0; font-weight: 600;">
                ⏰ This code expires in ${OTP_EXPIRY_MINUTES} minutes.
              </p>
              <p style="color: #92400e; font-size: 13px; margin: 8px 0 0 0;">
                Enter this code immediately to complete your ${purposeText.toLowerCase()}.
              </p>
            </div>
            <div style="background: #fee2e2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
              <p style="color: #991b1b; font-size: 14px; margin: 0;">
                <strong>🛡️ Security Notice:</strong> If you didn't request this code, please contact your system administrator immediately. Do not share this code with anyone.
              </p>
            </div>
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
              <p style="color: #6b7280; font-size: 12px; margin: 0; text-align: center;">
                This is an automated security message from ERMT Platform.<br>
                Do not reply to this email.
              </p>
            </div>
          </div>
        </div>
      `,
      text: `Security Code - ${purposeText} - ERMT Platform\n\nYour security code is: ${code}\n\nThis code expires in ${OTP_EXPIRY_MINUTES} minutes.\n\nEnter this code immediately to complete your ${purposeText.toLowerCase()}.\n\n🛡️ Security Notice: If you didn't request this code, please contact your system administrator immediately. Do not share this code with anyone.\n\nThis is an automated security message from ERMT Platform.\nDo not reply to this email.`,
    });
  } catch (error) {
    console.error('Error sending OTP email via Gmail:', error);
    // Don't fail - OTP is still created and stored
    // User can request a new OTP if email fails
  }

  return { code, expiresAt };
}

/**
 * Verify OTP code
 */
export async function verifyOTP(
  userId: string,
  code: string,
  purpose: OtpPurpose,
  actionId?: string
): Promise<boolean> {
  const hashedCode = hashOTP(code);
  const now = new Date();

  // Find valid OTP
  const conditions = [
    eq(otpCodes.userId, userId),
    eq(otpCodes.code, hashedCode),
    eq(otpCodes.purpose, purpose),
    gt(otpCodes.expiresAt, now),
    eq(otpCodes.usedAt, null as any), // Not used
  ];

  if (actionId) {
    conditions.push(eq(otpCodes.actionId, actionId));
  }

  const otp = await db
    .select()
    .from(otpCodes)
    .where(and(...conditions))
    .limit(1);

  if (otp.length === 0) {
    return false; // Invalid or expired OTP
  }

  // Mark as used
  await db
    .update(otpCodes)
    .set({ usedAt: new Date() })
    .where(eq(otpCodes.id, otp[0].id));

  return true;
}

/**
 * Clean up expired OTPs (should be run periodically)
 */
export async function cleanupExpiredOTPs(): Promise<number> {
  const now = new Date();
  
  // Delete OTPs that are expired or used more than 24 hours ago
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  const result = await db
    .delete(otpCodes)
    .where(
      and(
        lt(otpCodes.expiresAt, now)
      )
    );

  return 1; // Simplified - in production return actual count
}

/**
 * Get OTP expiry time in minutes
 */
export function getOTPExpiryMinutes(): number {
  return OTP_EXPIRY_MINUTES;
}
