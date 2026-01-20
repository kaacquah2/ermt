/**
 * Protected Layout Wrapper
 * 
 * Use this wrapper in page layouts that require authentication.
 * This follows Next.js 16 best practices by handling auth in server components.
 */

import { requireAuth } from '@/lib/auth-proxy';
import { redirect } from 'next/navigation';

export async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAuth();
    return <>{children}</>;
  } catch (error) {
    // requireAuth throws redirect, so this shouldn't be reached
    redirect('/login');
  }
}
