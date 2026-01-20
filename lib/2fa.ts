import { generateSecret, generateURI, verify } from 'otplib';
import { db } from './proxy';
import { users } from './db/schema';
import { eq } from 'drizzle-orm';

// QRCode generation - using a simple approach
// In production, use: npm install qrcode @types/qrcode
async function generateQRCode(data: string): Promise<string> {
  // For now, return a data URL placeholder
  // In production, use: return QRCode.toDataURL(data);
  // Using a simple base64 approach for now
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(data)}`;
  return qrCodeUrl;
}

export interface TwoFactorSetup {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

/**
 * Generate a new 2FA secret for a user
 */
export async function generate2FASecret(userId: string): Promise<TwoFactorSetup> {
  const secret = generateSecret();

  // Generate backup codes (8 codes, 8 characters each)
  const backupCodes = Array.from({ length: 8 }, () =>
    Math.random().toString(36).substring(2, 10).toUpperCase()
  );

  // Generate QR code
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const userEmail = user[0]?.email || 'user';
  const serviceName = 'ERMT Platform';
  const otpAuthUrl = generateURI({ issuer: serviceName, label: userEmail, secret });
  
  const qrCode = await generateQRCode(otpAuthUrl);

  return {
    secret,
    qrCode,
    backupCodes,
  };
}

/**
 * Verify a 2FA token
 */
export async function verify2FAToken(secret: string, token: string): Promise<boolean> {
  try {
    const result = await verify({ token, secret, epochTolerance: 30 });
    return result.valid;
  } catch (error) {
    console.error('2FA verification error:', error);
    return false;
  }
}

/**
 * Verify a backup code
 */
export async function verifyBackupCode(userId: string, code: string): Promise<boolean> {
  // In a real implementation, backup codes would be stored in the database
  // and marked as used. For now, this is a placeholder.
  // You would need to add a backup_codes table to the schema.
  return false;
}
