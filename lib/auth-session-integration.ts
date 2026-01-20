/**
 * NextAuth Session Integration
 * 
 * Integrates enterprise session management with NextAuth
 */

import { createSession } from './session-manager';
import { generateDeviceFingerprint } from './device-fingerprint';
import { isDeviceTrusted } from './session-manager';
import { getRequestMetadata } from './audit';

/**
 * Create enterprise session after NextAuth login
 * This should be called after NextAuth creates its session
 */
export async function createEnterpriseSession(
  userId: string,
  role: string,
  sessionToken: string,
  request: Request
): Promise<{ sessionId: string; deviceId: string; requiresDeviceVerification: boolean }> {
  const metadata = getRequestMetadata(request);

  // Generate device fingerprint
  const deviceInfo = generateDeviceFingerprint(
    metadata.userAgent || 'unknown',
    metadata.ipAddress,
    {} // Additional info can be passed from frontend
  );

  // Check if device is trusted
  const trusted = await isDeviceTrusted(userId, deviceInfo.fingerprint);

  // Create session
  const { sessionId, deviceId } = await createSession(
    userId,
    role,
    sessionToken,
    deviceInfo,
    metadata.ipAddress,
    metadata.userAgent
  );

  return {
    sessionId,
    deviceId,
    requiresDeviceVerification: !trusted,
  };
}
