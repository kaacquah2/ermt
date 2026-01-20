/**
 * Session Management Service
 * 
 * Enterprise-grade session management with device tracking,
 * role-based expiry, and idle timeout
 */

import { db } from './proxy';
import { sessions, devices, users } from './db/schema';
import { eq, and, gt, lt } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import type { NewSession, NewDevice } from './db/schema';
import { generateDeviceFingerprint, generateDeviceName } from './device-fingerprint';

export interface SessionConfig {
  durationHours: number;
  idleTimeoutMinutes: number;
}

// Role-based session configuration
const SESSION_CONFIG: Record<string, SessionConfig> = {
  'Super Admin': { durationHours: 8, idleTimeoutMinutes: 15 },
  'System Admin': { durationHours: 8, idleTimeoutMinutes: 15 },
  'Finance Officer': { durationHours: 8, idleTimeoutMinutes: 15 },
  'Finance Manager': { durationHours: 8, idleTimeoutMinutes: 15 },
  'Compliance Officer': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Compliance Manager': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Operations Manager': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Operations Officer': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Logistics Officer': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Warehouse Officer': { durationHours: 12, idleTimeoutMinutes: 30 },
  'HR Manager': { durationHours: 12, idleTimeoutMinutes: 30 },
  'HR Officer': { durationHours: 12, idleTimeoutMinutes: 30 },
  'Producer (Local Supplier)': { durationHours: 24, idleTimeoutMinutes: 30 },
  'Foreign Buyer': { durationHours: 24, idleTimeoutMinutes: 30 },
  'Auditor (Read-only)': { durationHours: 12, idleTimeoutMinutes: 30 },
};

const DEFAULT_CONFIG: SessionConfig = { durationHours: 24, idleTimeoutMinutes: 30 };

/**
 * Get session configuration for a role
 */
export function getSessionConfig(role: string): SessionConfig {
  return SESSION_CONFIG[role] || DEFAULT_CONFIG;
}

/**
 * Create a new session
 */
export async function createSession(
  userId: string,
  role: string,
  sessionToken: string,
  deviceInfo: {
    fingerprint: string;
    os: string;
    browser: string;
    location?: string;
  },
  ipAddress?: string,
  userAgent?: string
): Promise<{ sessionId: string; deviceId: string }> {
  const config = getSessionConfig(role);
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + config.durationHours);

  // Find or create device
  let device = await db
    .select()
    .from(devices)
    .where(
      and(
        eq(devices.userId, userId),
        eq(devices.deviceFingerprint, deviceInfo.fingerprint)
      )
    )
    .limit(1);

  let deviceId: string;

  if (device.length === 0) {
    // Create new device
    const deviceName = generateDeviceName(deviceInfo);
    const newDevice: NewDevice = {
      userId,
      deviceName,
      deviceFingerprint: deviceInfo.fingerprint,
      os: deviceInfo.os,
      browser: deviceInfo.browser,
      location: deviceInfo.location,
      trusted: false,
      firstSeen: new Date(),
      lastSeen: new Date(),
    };

    const inserted = await db.insert(devices).values(newDevice).returning();
    deviceId = inserted[0].id;
  } else {
    // Update existing device
    deviceId = device[0].id;
    await db
      .update(devices)
      .set({
        lastSeen: new Date(),
        os: deviceInfo.os,
        browser: deviceInfo.browser,
        location: deviceInfo.location || device[0].location,
        updatedAt: new Date(),
      })
      .where(eq(devices.id, deviceId));
  }

  // Create session
  const newSession: NewSession = {
    sessionToken,
    userId,
    roleAtLogin: role as any,
    deviceId,
    ipAddress: ipAddress || undefined,
    location: deviceInfo.location || undefined,
    userAgent: userAgent || undefined,
    createdAt: new Date(),
    lastActivityAt: new Date(),
    expires: expiresAt,
  };

  const inserted = await db.insert(sessions).values(newSession).returning();

  return {
    sessionId: inserted[0].id,
    deviceId,
  };
}

/**
 * Update session activity (heartbeat)
 */
export async function updateSessionActivity(sessionToken: string): Promise<boolean> {
  try {
    const session = await db
      .select()
      .from(sessions)
      .where(eq(sessions.sessionToken, sessionToken))
      .limit(1);

    if (session.length === 0) {
      return false;
    }

    const sess = session[0];

    // Check if session is expired or revoked
    if (sess.revokedAt || new Date(sess.expires) < new Date()) {
      return false;
    }

    // Check idle timeout
    const config = getSessionConfig(sess.roleAtLogin);
    const lastActivity = sess.lastActivityAt;
    const idleTimeout = new Date(lastActivity);
    idleTimeout.setMinutes(idleTimeout.getMinutes() + config.idleTimeoutMinutes);

    if (new Date() > idleTimeout) {
      // Session expired due to idle timeout
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.id, sess.id));
      return false;
    }

    // Update last activity
    await db
      .update(sessions)
      .set({ lastActivityAt: new Date() })
      .where(eq(sessions.id, sess.id));

    return true;
  } catch (error) {
    console.error('Error updating session activity:', error);
    return false;
  }
}

/**
 * Revoke a session
 */
export async function revokeSession(sessionToken: string): Promise<boolean> {
  try {
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.sessionToken, sessionToken));

    return true;
  } catch (error) {
    console.error('Error revoking session:', error);
    return false;
  }
}

/**
 * Revoke all sessions for a user
 */
export async function revokeAllUserSessions(userId: string, excludeSessionToken?: string): Promise<number> {
  try {
    const { ne } = await import('drizzle-orm');
    
    let conditions: any[] = [
      eq(sessions.userId, userId),
      eq(sessions.revokedAt, null as any), // Not already revoked
    ];

    if (excludeSessionToken) {
      // Exclude current session
      const currentSession = await db
        .select()
        .from(sessions)
        .where(eq(sessions.sessionToken, excludeSessionToken))
        .limit(1);

      if (currentSession.length > 0) {
        conditions.push(ne(sessions.id, currentSession[0].id));
      }
    }

    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(...conditions));

    return 1; // Simplified - in production, return actual count
  } catch (error) {
    console.error('Error revoking all sessions:', error);
    return 0;
  }
}

/**
 * Get active sessions for a user
 */
export async function getUserSessions(userId: string) {
  const now = new Date();
  return await db
    .select({
      id: sessions.id,
      sessionToken: sessions.sessionToken,
      roleAtLogin: sessions.roleAtLogin,
      deviceId: sessions.deviceId,
      deviceName: devices.deviceName,
      ipAddress: sessions.ipAddress,
      location: sessions.location,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      lastActivityAt: sessions.lastActivityAt,
      expires: sessions.expires,
      revokedAt: sessions.revokedAt,
      trusted: devices.trusted,
    })
    .from(sessions)
    .leftJoin(devices, eq(sessions.deviceId, devices.id))
    .where(
      and(
        eq(sessions.userId, userId),
        gt(sessions.expires, now),
        eq(sessions.revokedAt, null as any)
      )
    )
    .orderBy(sessions.lastActivityAt);
}

/**
 * Check if device is trusted
 */
export async function isDeviceTrusted(userId: string, deviceFingerprint: string): Promise<boolean> {
  const device = await db
    .select()
    .from(devices)
    .where(
      and(
        eq(devices.userId, userId),
        eq(devices.deviceFingerprint, deviceFingerprint)
      )
    )
    .limit(1);

  return device.length > 0 && device[0].trusted === true;
}

/**
 * Mark device as trusted
 */
export async function trustDevice(deviceId: string): Promise<boolean> {
  try {
    await db
      .update(devices)
      .set({ trusted: true, updatedAt: new Date() })
      .where(eq(devices.id, deviceId));

    return true;
  } catch (error) {
    console.error('Error trusting device:', error);
    return false;
  }
}
