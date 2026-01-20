/**
 * Password Policy Configuration System
 * 
 * Stores and retrieves configurable password policy rules from database
 * Supports role-based policy overrides
 */

import { db } from './proxy';
import { systemSettings } from './db/schema';
import { eq } from 'drizzle-orm';

export interface PasswordPolicyConfig {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumber: boolean;
  requireSpecialChar: boolean;
  maxHistoryReuse: number; // Number of previous passwords to block
  passwordExpiryDays?: number | null; // Optional expiry (null/undefined/0 = no expiry)
  roleOverrides?: Record<string, Partial<PasswordPolicyConfig>>; // Role-specific overrides
}

const DEFAULT_POLICY: PasswordPolicyConfig = {
  minLength: 12,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSpecialChar: true,
  maxHistoryReuse: 8,
  passwordExpiryDays: undefined, // No expiry by default
  roleOverrides: {
    'Super Admin': { passwordExpiryDays: 90 },
    'System Admin': { passwordExpiryDays: 90 },
    'Finance Officer': { passwordExpiryDays: 90 },
    'Finance Manager': { passwordExpiryDays: 90 },
    'Compliance Officer': { passwordExpiryDays: 90 },
    'Compliance Manager': { passwordExpiryDays: 90 },
  },
};

const POLICY_SETTING_KEY = 'password_policy';

/**
 * Get password policy configuration
 * Falls back to defaults if not configured
 */
export async function getPasswordPolicy(role?: string): Promise<PasswordPolicyConfig> {
  try {
    const setting = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, POLICY_SETTING_KEY))
      .limit(1);

    if (setting.length === 0) {
      // Return default with role override if applicable
      return getPolicyWithRoleOverride(DEFAULT_POLICY, role);
    }

    const config = setting[0].value as PasswordPolicyConfig;
    return getPolicyWithRoleOverride(config, role);
  } catch (error) {
    console.error('Error fetching password policy:', error);
    return getPolicyWithRoleOverride(DEFAULT_POLICY, role);
  }
}

/**
 * Apply role-specific overrides to policy
 */
function getPolicyWithRoleOverride(
  basePolicy: PasswordPolicyConfig,
  role?: string
): PasswordPolicyConfig {
  if (!role || !basePolicy.roleOverrides || !basePolicy.roleOverrides[role]) {
    return { ...basePolicy, roleOverrides: undefined };
  }

  const override = basePolicy.roleOverrides[role];
  return {
    ...basePolicy,
    ...override,
    roleOverrides: undefined, // Remove from final config
  };
}

/**
 * Save password policy configuration
 * Only admins with 'manage-settings' permission should call this
 */
export async function savePasswordPolicy(
  config: PasswordPolicyConfig,
  updatedBy: string
): Promise<void> {
  try {
    // Check if setting exists
    const existing = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, POLICY_SETTING_KEY))
      .limit(1);

    const policyData = {
      ...config,
      updatedAt: new Date().toISOString(),
    };

    if (existing.length === 0) {
      // Create new setting
      await db.insert(systemSettings).values({
        key: POLICY_SETTING_KEY,
        value: policyData as any,
        category: 'security',
        description: 'Password policy configuration',
        updatedBy,
      });
    } else {
      // Update existing setting
      await db
        .update(systemSettings)
        .set({
          value: policyData as any,
          updatedBy,
          updatedAt: new Date(),
        })
        .where(eq(systemSettings.key, POLICY_SETTING_KEY));
    }
  } catch (error) {
    console.error('Error saving password policy:', error);
    throw error;
  }
}

/**
 * Get password expiry date for a role
 */
export async function getPasswordExpiryDate(role?: string): Promise<Date | null> {
  const policy = await getPasswordPolicy(role);
  
  if (!policy.passwordExpiryDays) {
    return null; // No expiry
  }

  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + policy.passwordExpiryDays);
  return expiryDate;
}

/**
 * Check if password is expired for a user
 */
export function isPasswordExpired(passwordExpiresAt: Date | null | undefined): boolean {
  if (!passwordExpiresAt) {
    return false; // No expiry set
  }

  return new Date(passwordExpiresAt) < new Date();
}
