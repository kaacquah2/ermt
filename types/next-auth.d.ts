import 'next-auth';
import 'next-auth/jwt';
import type { UserRole } from '@/lib/roles';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: UserRole;
      department?: string | null;
      securityLevel?: string | null;
      mustChangePassword?: boolean;
      status?: string | null;
      // Existing custom field used across auth flows
      passwordState?: 'SET' | 'RESET_REQUIRED' | 'EXPIRED' | 'FIRST_LOGIN';
    };
  }

  interface User {
    id: string;
    email: string;
    name?: string | null;
    role: UserRole;
    department?: string | null;
    securityLevel?: string | null;
    mustChangePassword?: boolean;
    status?: string | null;
    passwordState?: 'SET' | 'RESET_REQUIRED' | 'EXPIRED' | 'FIRST_LOGIN';
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
    department?: string | null;
    securityLevel?: string | null;
    mustChangePassword?: boolean;
    status?: string | null;
    passwordState?: 'SET' | 'RESET_REQUIRED' | 'EXPIRED' | 'FIRST_LOGIN';
  }
}
