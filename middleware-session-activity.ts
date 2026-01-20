/**
 * Middleware Helper for Session Activity
 * 
 * Updates session activity on authenticated requests
 */

/**
 * Update session activity for authenticated requests
 * Call this in middleware or API route handlers
 * 
 * @param authResult - The auth result from NextAuth middleware
 */
export async function updateSessionActivityIfAuthenticated(authResult: any): Promise<void> {
  try {
    // Get session token from auth result
    // In NextAuth middleware, the session token is available via the request
    // We'll need to extract it from the auth context
    
    // For now, this is a placeholder - actual implementation depends on NextAuth internals
    // The session token update will be handled in API routes via a separate endpoint
  } catch (error) {
    // Silently fail - don't break requests if session update fails
    console.error('Error updating session activity:', error);
  }
}
