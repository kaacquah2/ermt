/**
 * Device Fingerprinting Utility
 * 
 * Generates device fingerprints for tracking and recognition
 */

import crypto from 'crypto';

export interface DeviceInfo {
  userAgent: string;
  ipAddress?: string;
  screenResolution?: string;
  timezone?: string;
  language?: string;
  platform?: string;
}

export interface DeviceFingerprint {
  fingerprint: string; // Hash of device characteristics
  os: string;
  browser: string;
  location?: string;
}

/**
 * Generate device fingerprint from request headers and client info
 */
export function generateDeviceFingerprint(
  userAgent: string,
  ipAddress?: string,
  additionalInfo?: Partial<DeviceInfo>
): DeviceFingerprint {
  // Extract OS and browser from user agent
  const { os, browser } = parseUserAgent(userAgent);

  // Create fingerprint string from various characteristics
  const fingerprintComponents = [
    userAgent,
    ipAddress || 'unknown',
    additionalInfo?.screenResolution || 'unknown',
    additionalInfo?.timezone || 'unknown',
    additionalInfo?.language || 'unknown',
    additionalInfo?.platform || 'unknown',
  ];

  // Generate hash
  const fingerprintString = fingerprintComponents.join('|');
  const fingerprint = crypto
    .createHash('sha256')
    .update(fingerprintString)
    .digest('hex');

  // Get approximate location from IP (simplified - in production use GeoIP service)
  const location = getLocationFromIP(ipAddress);

  return {
    fingerprint,
    os,
    browser,
    location,
  };
}

/**
 * Parse user agent to extract OS and browser
 */
function parseUserAgent(userAgent: string): { os: string; browser: string } {
  let os = 'Unknown';
  let browser = 'Unknown';

  // OS detection
  if (userAgent.includes('Windows')) os = 'Windows';
  else if (userAgent.includes('Mac OS X') || userAgent.includes('Macintosh')) os = 'macOS';
  else if (userAgent.includes('Linux')) os = 'Linux';
  else if (userAgent.includes('Android')) os = 'Android';
  else if (userAgent.includes('iOS') || userAgent.includes('iPhone') || userAgent.includes('iPad')) os = 'iOS';

  // Browser detection
  if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) browser = 'Chrome';
  else if (userAgent.includes('Firefox')) browser = 'Firefox';
  else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) browser = 'Safari';
  else if (userAgent.includes('Edg')) browser = 'Edge';
  else if (userAgent.includes('Opera') || userAgent.includes('OPR')) browser = 'Opera';

  // Extract version if possible
  const chromeMatch = userAgent.match(/Chrome\/(\d+)/);
  const firefoxMatch = userAgent.match(/Firefox\/(\d+)/);
  const safariMatch = userAgent.match(/Version\/(\d+)/);
  
  if (chromeMatch) browser += ` ${chromeMatch[1]}`;
  else if (firefoxMatch) browser += ` ${firefoxMatch[1]}`;
  else if (safariMatch) browser += ` ${safariMatch[1]}`;

  return { os, browser };
}

/**
 * Get approximate location from IP address
 * In production, use a GeoIP service like MaxMind GeoIP2
 */
function getLocationFromIP(ipAddress?: string): string | undefined {
  if (!ipAddress || ipAddress === 'unknown' || ipAddress.startsWith('127.') || ipAddress.startsWith('192.168.')) {
    return undefined;
  }

  // Simplified - in production, use GeoIP service
  // For now, return undefined and let the system populate it later
  return undefined;
}

/**
 * Generate device name from device info
 */
export function generateDeviceName(deviceInfo: DeviceFingerprint): string {
  const parts: string[] = [];

  if (deviceInfo.os && deviceInfo.os !== 'Unknown') {
    parts.push(deviceInfo.os);
  }

  if (deviceInfo.browser && deviceInfo.browser !== 'Unknown') {
    const browserName = deviceInfo.browser.split(' ')[0]; // Remove version
    parts.push(browserName);
  }

  if (deviceInfo.location) {
    parts.push(deviceInfo.location);
  }

  if (parts.length === 0) {
    return 'Unknown Device';
  }

  return parts.join(' - ');
}
