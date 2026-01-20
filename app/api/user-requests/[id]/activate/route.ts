import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { userRequests, users, passwordHistory } from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';
import bcrypt from 'bcryptjs';
import { validatePasswordPolicy, checkPasswordHistory } from '@/lib/password-policy';
import { getPasswordPolicy, getPasswordExpiryDate } from '@/lib/password-policy-config';

/**
 * POST /api/user-requests/[id]/activate
 * User activates their account (public endpoint, no auth required)
 * 
 * This endpoint is called when user clicks activation link
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const body = await parseJsonBody<{
    token: string;
    password: string;
  }>(request);

  if (!body?.token || !body?.password) {
    return apiError('Token and password are required', 400);
  }

  const metadata = getRequestMetadata(request);

  try {
    const { id } = await params;

    // Get the request
    const [userRequest] = await db
      .select()
      .from(userRequests)
      .where(
        and(
          eq(userRequests.id, id),
          eq(userRequests.activationToken, body.token)
        )
      )
      .limit(1);

    if (!userRequest) {
      return apiError('Invalid activation token', 400);
    }

    // Check if token is expired
    if (!userRequest.activationTokenExpires || new Date() > new Date(userRequest.activationTokenExpires)) {
      return apiError('Activation token has expired. Please contact your administrator.', 400);
    }

    // Check if already activated
    if (userRequest.status === 'active') {
      return apiError('Account is already activated', 400);
    }

    // Check if provisioned
    if (userRequest.status !== 'provisioned' || !userRequest.userId) {
      return apiError('Account has not been provisioned yet', 400);
    }

    // Get user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userRequest.userId))
      .limit(1);

    if (!user) {
      return apiError('User account not found', 404);
    }

    // Get password policy for user's role
    const policy = await getPasswordPolicy(user.role);
    
    // Validate password against policy
    const policyResult = await validatePasswordPolicy(body.password, [], undefined, user.role);
    if (!policyResult.isValid) {
      return apiError(`Password does not meet requirements: ${policyResult.errors.join(', ')}`, 400);
    }

    // Check password history (should be empty for first login, but check anyway)
    const history = await db
      .select()
      .from(passwordHistory)
      .where(eq(passwordHistory.userId, user.id))
      .orderBy(desc(passwordHistory.createdAt))
      .limit(policy.maxHistoryReuse);

    const previousHashes = history.map(h => h.passwordHash);
    const isInHistory = await checkPasswordHistory(
      body.password,
      previousHashes,
      async (pwd: string, hash: string) => bcrypt.compare(pwd, hash)
    );

    if (isInHistory) {
      return apiError(`Password cannot be one of your last ${policy.maxHistoryReuse} passwords`, 400);
    }

    // Calculate password expiry date
    const passwordExpiresAt = await getPasswordExpiryDate(user.role);

    // Hash new password
    const hashedPassword = await bcrypt.hash(body.password, 12);

    // Update user password and activate with FIRST_LOGIN state
    // After password is set, state will be SET
    await db.transaction(async (tx) => {
      // Save password to history
      await tx.insert(passwordHistory).values({
        userId: user.id,
        passwordHash: hashedPassword,
      });

      // Update user
      await tx
        .update(users)
        .set({
          password: hashedPassword,
          passwordState: 'SET', // Password is now set
          isActive: true,
          emailVerified: new Date(),
          passwordChangedAt: new Date(),
          passwordExpiresAt: passwordExpiresAt,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userRequest.userId));
    });

    // Update request status
    await db
      .update(userRequests)
      .set({
        status: 'active' as any,
        activationToken: null, // Clear token after use
        activationTokenExpires: null,
        updatedAt: new Date(),
      })
      .where(eq(userRequests.id, id));

    // Create audit log
    await createAuditLog({
      userId: userRequest.userId,
      action: 'PASSWORD_SET',
      entityType: 'user',
      entityId: userRequest.userId,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      metadata: {
        initiator: 'first-login',
        strength: policyResult.strength,
        requestNumber: userRequest.requestNumber,
        email: userRequest.email,
      },
    });

    return apiSuccess({
      message: 'Account activated successfully',
      userId: userRequest.userId,
      email: userRequest.email,
    });
  } catch (error) {
    console.error('Error activating account:', error);
    return apiError('Failed to activate account', 500);
  }
}

/**
 * GET /api/user-requests/[id]/activate
 * Verify activation token (for frontend validation)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!token) {
    return apiError('Token is required', 400);
  }

  try {
    const { id } = await params;

    const [userRequest] = await db
      .select()
      .from(userRequests)
      .where(
        and(
          eq(userRequests.id, id),
          eq(userRequests.activationToken, token)
        )
      )
      .limit(1);

    if (!userRequest) {
      return apiError('Invalid activation token', 400);
    }

    // Check if token is expired
    if (!userRequest.activationTokenExpires || new Date() > new Date(userRequest.activationTokenExpires)) {
      return apiError('Activation token has expired', 400);
    }

    // Check if already activated
    if (userRequest.status === 'active') {
      return apiError('Account is already activated', 400);
    }

    return apiSuccess({
      valid: true,
      email: userRequest.email,
      fullName: userRequest.fullName,
    });
  } catch (error) {
    console.error('Error verifying activation token:', error);
    return apiError('Failed to verify activation token', 500);
  }
}
