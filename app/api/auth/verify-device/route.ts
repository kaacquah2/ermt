import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { verifyOTP } from '@/lib/otp-manager';
import { trustDevice, createSession } from '@/lib/session-manager';
import { generateDeviceFingerprint } from '@/lib/device-fingerprint';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { db } from '@/lib/proxy';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * POST /api/auth/verify-device
 * Verify OTP for new device and create session
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { otp, deviceFingerprint, trustDevice: shouldTrust, userAgent, screenResolution, timezone, language, platform } = body;

    if (!otp || !deviceFingerprint) {
      return apiError('OTP and device fingerprint are required', 400);
    }

    // Get user from session (they should be logged in via NextAuth)
    const context = await requireAuth(request);
    if (context instanceof Response) return context;

    const metadata = getRequestMetadata(request);

    // Verify OTP
    const isValid = await verifyOTP(
      context.userId,
      otp,
      'device_verification'
    );

    if (!isValid) {
      await createAuditLog({
        userId: context.userId,
        action: 'DEVICE_VERIFICATION_FAILED',
        entityType: 'device',
        entityId: deviceFingerprint,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: { reason: 'invalid_otp' },
      });
      return apiError('Invalid or expired OTP code', 400);
    }

    // Get user details
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    // Generate device info
    const deviceInfo = generateDeviceFingerprint(
      userAgent || metadata.userAgent || 'unknown',
      metadata.ipAddress,
      { screenResolution, timezone, language, platform }
    );

    // Verify fingerprint matches
    if (deviceInfo.fingerprint !== deviceFingerprint) {
      return apiError('Device fingerprint mismatch', 400);
    }

    // Find device
    const { devices } = await import('@/lib/db/schema');
    const { and: andOp, eq: eqOp } = await import('drizzle-orm');
    
    const deviceList = await db
      .select()
      .from(devices)
      .where(
        andOp(
          eqOp(devices.userId, context.userId),
          eqOp(devices.deviceFingerprint, deviceFingerprint)
        )
      )
      .limit(1);

    if (deviceList.length === 0) {
      return apiError('Device not found', 404);
    }

    const device = deviceList[0];

    // Trust device if requested
    if (shouldTrust) {
      await trustDevice(device.id);
    }

    // Create session (NextAuth session token will be created separately)
    // For now, we'll just mark device as verified
    // The actual session creation happens in NextAuth callbacks

    // Audit log
    await createAuditLog({
      userId: context.userId,
      action: 'DEVICE_VERIFIED',
      entityType: 'device',
      entityId: device.id,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        deviceName: device.deviceName,
        trusted: shouldTrust || false,
      },
    });

    return apiSuccess({
      message: 'Device verified successfully',
      deviceId: device.id,
      trusted: shouldTrust || device.trusted,
    });
  } catch (error) {
    console.error('Error verifying device:', error);
    return apiError('Failed to verify device', 500);
  }
}

/**
 * POST /api/auth/resend-device-otp
 * Resend OTP for device verification
 */
export async function PUT(request: NextRequest) {
  try {
    const context = await requireAuth(request);
    if (context instanceof Response) return context;

    const { createAndSendOTP } = await import('@/lib/otp-manager');
    const { db } = await import('@/lib/proxy');
    const { users } = await import('@/lib/db/schema');
    const { eq } = await import('drizzle-orm');

    // Get user email
    const user = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    // Generate and send new OTP
    const { code, expiresAt } = await createAndSendOTP(
      context.userId,
      user[0].email,
      'device_verification'
    );

    return apiSuccess({
      message: 'OTP sent successfully',
      expiresAt,
    });
  } catch (error) {
    console.error('Error resending OTP:', error);
    return apiError('Failed to resend OTP', 500);
  }
}
