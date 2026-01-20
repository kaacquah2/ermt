import "server-only";

import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { db } from './proxy';
import { users } from './db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import type { NextAuthConfig } from 'next-auth';
import { isPasswordExpired } from './password-policy-config';
import { isUserRole, roleDepartment, roleSecurityLevel, type UserRole } from './roles';

export const authConfig = {
  pages: {
    signIn: '/login',
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith('/dashboard');
      const isOnToday = nextUrl.pathname.startsWith('/today');
      if (isOnDashboard) {
        if (isLoggedIn) return true;
        return false; // Redirect unauthenticated users to login page
      } else if (isOnToday) {
        if (isLoggedIn) return true;
        return false;
      } else if (isLoggedIn && nextUrl.pathname.startsWith('/login')) {
        return Response.redirect(new URL('/today', nextUrl));
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role as UserRole;
        token.department = (user as any).department ?? null;
        token.securityLevel = (user as any).securityLevel ?? null;
        token.mustChangePassword = (user as any).mustChangePassword ?? false;
        token.status = (user as any).status ?? null;
        // @ts-ignore - custom field
        token.passwordState = (user as any).passwordState || 'SET';
      }
      
      // Refresh password state on session update
      if (trigger === 'update' && token.id) {
        try {
          const currentUser = await db
            .select({
              passwordState: users.passwordState,
              passwordExpiresAt: users.passwordExpiresAt,
              department: users.department,
              securityLevel: users.securityLevel,
              mustChangePassword: users.mustChangePassword,
              status: users.status,
            })
            .from(users)
            .where(eq(users.id, token.id as string))
            .limit(1);
          
          if (currentUser.length > 0) {
            let state = currentUser[0].passwordState || 'SET';
            // Check if password expired
            if (state === 'SET' && isPasswordExpired(currentUser[0].passwordExpiresAt)) {
              state = 'EXPIRED';
            }
            // @ts-ignore - custom field
            token.passwordState = state;
            token.department = currentUser[0].department ?? null;
            token.securityLevel = currentUser[0].securityLevel ?? null;
            token.mustChangePassword = currentUser[0].mustChangePassword ?? false;
            token.status = currentUser[0].status ?? null;
          }
        } catch (error) {
          console.error('Error refreshing password state:', error);
        }
      }
      
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
        session.user.department = (token as any).department ?? null;
        session.user.securityLevel = (token as any).securityLevel ?? null;
        session.user.mustChangePassword = (token as any).mustChangePassword ?? false;
        session.user.status = (token as any).status ?? null;
        // @ts-ignore - custom field
        session.user.passwordState = (token as any).passwordState || 'SET';
      }
      return session;
    },
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          const user = await db
            .select()
            .from(users)
            .where(eq(users.email, credentials.email as string))
            .limit(1);

          if (user.length === 0) {
            return null;
          }

          const foundUser = user[0];

          // Check if account is active
          if (!foundUser.isActive || foundUser.status !== 'active') {
            return null;
          }

          // Check if account is locked
          if (foundUser.accountLockedUntil && new Date(foundUser.accountLockedUntil) > new Date()) {
            throw new Error('ACCOUNT_LOCKED');
          }

          const isValidPassword = await bcrypt.compare(
            credentials.password as string,
            foundUser.password
          );

          if (!isValidPassword) {
            // Increment failed login attempts
            const newFailedAttempts = (foundUser.failedLoginAttempts || 0) + 1;
            const maxAttempts = 5;
            const lockDuration = 30 * 60 * 1000; // 30 minutes

            if (newFailedAttempts >= maxAttempts) {
              // Lock account
              await db
                .update(users)
                .set({
                  failedLoginAttempts: newFailedAttempts,
                  accountLockedUntil: new Date(Date.now() + lockDuration),
                  updatedAt: new Date(),
                })
                .where(eq(users.id, foundUser.id));
            } else {
              // Just increment attempts
              await db
                .update(users)
                .set({
                  failedLoginAttempts: newFailedAttempts,
                  updatedAt: new Date(),
                })
                .where(eq(users.id, foundUser.id));
            }

            return null;
          }

          // Check password state and expiry
          const passwordState = foundUser.passwordState || 'SET';
          const passwordExpired = isPasswordExpired(foundUser.passwordExpiresAt);
          
          // Determine final password state
          let finalPasswordState = passwordState;
          if (passwordExpired && passwordState === 'SET') {
            finalPasswordState = 'EXPIRED';
            // Update database to reflect expired state
            await db
              .update(users)
              .set({
                passwordState: 'EXPIRED',
                updatedAt: new Date(),
              })
              .where(eq(users.id, foundUser.id));
          }

          // Password is valid - reset failed attempts and update last login
          await db
            .update(users)
            .set({
              failedLoginAttempts: 0,
              accountLockedUntil: null,
              lastLogin: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(users.id, foundUser.id));

          // Return user with password state for middleware/routes to handle
          if (!isUserRole(foundUser.role)) {
            // If the DB contains an unknown/unapproved role, treat as unsafe.
            return null;
          }

          return {
            id: foundUser.id,
            email: foundUser.email,
            name: foundUser.name,
            role: foundUser.role,
            department: foundUser.department ?? roleDepartment(foundUser.role),
            securityLevel: foundUser.securityLevel ?? roleSecurityLevel(foundUser.role),
            mustChangePassword: foundUser.mustChangePassword ?? finalPasswordState !== 'SET',
            status: foundUser.status ?? (foundUser.isActive ? 'active' : 'inactive'),
            passwordState: finalPasswordState,
          } as any;
        } catch (error) {
          if (error instanceof Error && error.message === 'ACCOUNT_LOCKED') {
            throw error;
          }
          console.error('Auth error:', error);
          return null;
        }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
