/**
 * Enterprise Password Policy Validation
 * 
 * Enforces enterprise-grade password requirements:
 * - Minimum length (12 characters)
 * - Uppercase + lowercase
 * - Number + special character
 * - Password history check (prevents reuse of last N passwords)
 */

export interface PasswordPolicyResult {
  isValid: boolean;
  errors: string[];
  strength: 'weak' | 'medium' | 'strong' | 'very-strong';
}

export interface PasswordPolicyConfig {
  minLength?: number;
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireNumber?: boolean;
  requireSpecialChar?: boolean;
  maxHistoryReuse?: number; // Number of previous passwords to check
}

const DEFAULT_CONFIG: Required<PasswordPolicyConfig> = {
  minLength: 12,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSpecialChar: true,
  maxHistoryReuse: 8, // Updated to 8 as per requirements
};

/**
 * Validate password against enterprise policy
 * Now supports async config loading from database
 */
export async function validatePasswordPolicy(
  password: string,
  previousPasswordHashes: string[] = [],
  config?: PasswordPolicyConfig,
  role?: string
): Promise<PasswordPolicyResult> {
  const errors: string[] = [];
  
  // If config not provided, load from database
  let fullConfig: Required<PasswordPolicyConfig>;
  if (config) {
    fullConfig = { ...DEFAULT_CONFIG, ...config };
  } else {
    // Import dynamically to avoid circular dependency
    const { getPasswordPolicy } = await import('./password-policy-config');
    const dbConfig = await getPasswordPolicy(role);
    fullConfig = {
      minLength: dbConfig.minLength,
      requireUppercase: dbConfig.requireUppercase,
      requireLowercase: dbConfig.requireLowercase,
      requireNumber: dbConfig.requireNumber,
      requireSpecialChar: dbConfig.requireSpecialChar,
      maxHistoryReuse: dbConfig.maxHistoryReuse,
    };
  }

  // Minimum length
  if (password.length < fullConfig.minLength) {
    errors.push(`Password must be at least ${fullConfig.minLength} characters long`);
  }

  // Uppercase
  if (fullConfig.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  // Lowercase
  if (fullConfig.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  // Number
  if (fullConfig.requireNumber && !/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  // Special character
  if (fullConfig.requireSpecialChar && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  // Calculate strength
  const strength = calculatePasswordStrength(password);

  return {
    isValid: errors.length === 0,
    errors,
    strength,
  };
}

/**
 * Synchronous version for client-side validation (uses defaults)
 * For server-side, use the async version above
 */
export function validatePasswordPolicySync(
  password: string,
  config: PasswordPolicyConfig = {}
): PasswordPolicyResult {
  const errors: string[] = [];
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  
  // Minimum length
  if (password.length < fullConfig.minLength) {
    errors.push(`Password must be at least ${fullConfig.minLength} characters long`);
  }

  // Uppercase
  if (fullConfig.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  // Lowercase
  if (fullConfig.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  // Number
  if (fullConfig.requireNumber && !/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  // Special character
  if (fullConfig.requireSpecialChar && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  // Calculate strength
  const strength = calculatePasswordStrength(password);

  return {
    isValid: errors.length === 0,
    errors,
    strength,
  };
}

/**
 * Calculate password strength
 */
function calculatePasswordStrength(password: string): 'weak' | 'medium' | 'strong' | 'very-strong' {
  let score = 0;

  // Length score
  if (password.length >= 12) score += 2;
  else if (password.length >= 8) score += 1;

  // Character variety
  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score += 1;

  // Length bonus
  if (password.length >= 16) score += 1;
  if (password.length >= 20) score += 1;

  if (score <= 3) return 'weak';
  if (score <= 5) return 'medium';
  if (score <= 7) return 'strong';
  return 'very-strong';
}

/**
 * Check if password matches any in history
 * Note: This should be called with hashed passwords from database
 */
export async function checkPasswordHistory(
  password: string,
  previousPasswordHashes: string[],
  bcryptCompare: (password: string, hash: string) => Promise<boolean>
): Promise<boolean> {
  for (const hash of previousPasswordHashes) {
    const matches = await bcryptCompare(password, hash);
    if (matches) {
      return true; // Password found in history
    }
  }
  return false; // Password not in history
}
