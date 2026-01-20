import { NextRequest } from 'next/server';
import { apiError, apiSuccess } from '@/lib/api-helpers';
import { requireAuth } from '@/lib/api-helpers';
import { createSession, isDeviceTrusted } from '@/lib/session-manager';
import { generateDeviceFingerprint } from '@/lib/device-fingerprint';
import { createAndSendOTP } from '@/lib/otp-manager';
import { getRequestMetadata } from '@/lib/audit';
import { createAuditLog } from '@/lib/audit';
import { getAuthSessionTokenFromCookies } from '@/lib/auth-cookies';
import { db } from '@/lib/proxy';
import { devices, sessions, users } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';

/**
 * POST /api/auth/check-device
 * Check if device needs verification after login
 * Called by frontend after successful login
 */
export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  try {
    const body = await request.json();
    const { userAgent, screenResolution, timezone, language, platform } = body;

    const metadata = getRequestMetadata(request);

    // Load user email once (used for demo bypass + OTP delivery)
    const user = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);

    if (user.length === 0) {
      return apiError('User not found', 404);
    }

    // Generate device fingerprint
    const deviceInfo = generateDeviceFingerprint(
      userAgent || metadata.userAgent || 'unknown',
      metadata.ipAddress,
      { screenResolution, timezone, language, platform }
    );

    // Ensure enterprise session record exists (role_at_login, device_id, session_expiry)
    // NextAuth (JWT strategy) stores the token in a cookie; we mirror that token into our DB-backed
    // enterprise sessions table for device trust + step-up + audit trails.
    const sessionToken = getAuthSessionTokenFromCookies(request.cookies);

    if (sessionToken) {
      const existingSession = await db
        .select({ id: sessions.id })
        .from(sessions)
        .where(eq(sessions.sessionToken, sessionToken))
        .limit(1);

      if (existingSession.length === 0) {
        await createSession(
          context.userId,
          String(context.userRole),
          sessionToken,
          {
            fingerprint: deviceInfo.fingerprint,
            os: deviceInfo.os,
            browser: deviceInfo.browser,
            location: deviceInfo.location,
          },
          metadata.ipAddress,
          metadata.userAgent
        );
      }
    }

    // Check if device is trusted
    const trusted = await isDeviceTrusted(context.userId, deviceInfo.fingerprint);

    // Seeded demo users bypass device verification (auto-trust current device)
    // This keeps real onboarding (HR/admin provisioned users) fully protected.
    const demoDomain = process.env.SEED_DEMO_DOMAIN || 'demo.ermt.local';
    const isDemoUser = user[0].email.toLowerCase().endsWith(`@${demoDomain}`);

    if (isDemoUser) {
      // Upsert this device as trusted so future checks also pass.
      const existingDevice = await db
        .select({ id: devices.id })
        .from(devices)
        .where(
          and(
            eq(devices.userId, context.userId),
            eq(devices.deviceFingerprint, deviceInfo.fingerprint)
          )
        )
        .limit(1);

      if (existingDevice.length === 0) {
        await db.insert(devices).values({
          userId: context.userId,
          deviceName: `${deviceInfo.os} - ${deviceInfo.browser}`,
          deviceFingerprint: deviceInfo.fingerprint,
          os: deviceInfo.os,
          browser: deviceInfo.browser,
          location: deviceInfo.location,
          trusted: true,
          firstSeen: new Date(),
          lastSeen: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      } else {
        await db
          .update(devices)
          .set({
            trusted: true,
            lastSeen: new Date(),
            os: deviceInfo.os,
            browser: deviceInfo.browser,
            location: deviceInfo.location,
            updatedAt: new Date(),
          })
          .where(eq(devices.id, existingDevice[0].id));
      }

      await createAuditLog({
        userId: context.userId,
        action: 'DEVICE_VERIFICATION_BYPASSED',
        entityType: 'device',
        entityId: deviceInfo.fingerprint,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent,
        metadata: {
          reason: 'seeded_demo_user',
          demoDomain,
          deviceName: deviceInfo.os + ' - ' + deviceInfo.browser,
        },
      });

      return apiSuccess({
        requiresVerification: false,
        deviceTrusted: true,
        bypassedForDemoUser: true,
      });
    }

    if (trusted) {
      return apiSuccess({
        requiresVerification: false,
        deviceTrusted: true,
      });
    }

    // Device not trusted - send OTP
    // Generate and send OTP via Gmail
    const { code, expiresAt } = await createAndSendOTP(
      context.userId,
      user[0].email,
      'device_verification'
    );

    await createAuditLog({
      userId: context.userId,
      action: 'NEW_DEVICE_DETECTED',
      entityType: 'device',
      entityId: deviceInfo.fingerprint,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        deviceName: deviceInfo.os + ' - ' + deviceInfo.browser,
        location: deviceInfo.location,
      },
    });

    return apiSuccess({
      requiresVerification: true,
      deviceFingerprint: deviceInfo.fingerprint,
      deviceName: deviceInfo.os + ' - ' + deviceInfo.browser,
      expiresAt,
    });
  } catch (error) {
    console.error('Error checking device:', error);
    return apiError('Failed to check device', 500);
  }
}
