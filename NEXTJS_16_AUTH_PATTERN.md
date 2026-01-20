# Next.js 16 Authentication Pattern

## Overview
This project has been updated to follow Next.js 16 best practices for authentication, using the proxy pattern instead of heavy middleware.

## Architecture

### 1. Minimal Proxy (`proxy.ts`)
- **Purpose**: Only handles basic redirects
- **Responsibilities**:
  - Redirect unauthenticated users to `/login`
  - Redirect authenticated users away from `/login`
  - Allow public assets and API auth routes
- **Does NOT**: Handle complex auth logic, role checks, or route permissions

### 2. Auth Proxy (`lib/auth-proxy.ts`)
- **Purpose**: Server-side auth utilities
- **Usage**: Route handlers, server components, server actions
- **Functions**:
  - `getAuthContext()` - Get current user (returns null if not authenticated)
  - `requireAuth()` - Require authentication (throws redirect if not)
  - `requireRole(role)` - Require specific role
  - `canAccess(pathname)` - Check route access
  - `requireRouteAccess(pathname)` - Require route access
  - `getAuthFromRequest(request)` - Get auth from NextRequest

### 3. API Helpers (`lib/api-helpers.ts`)
- **Purpose**: Utilities for API route handlers
- **Updated**: Now uses `auth-proxy` instead of direct auth calls
- **Functions**:
  - `getApiContext(request)` - Get auth context from request
  - `requireAuth(request)` - Require auth in API route
  - `requireRouteAccess(request, path)` - Require route access
  - `apiError()` / `apiSuccess()` - Standard responses

## Usage Patterns

### In Route Handlers (API Routes)

```typescript
// app/api/protected/route.ts
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context; // Unauthorized
  
  // Use context.userId, context.userRole, etc.
  return apiSuccess({ data: 'protected data' });
}
```

### In Server Components

```typescript
// app/dashboard/page.tsx
import { requireAuth } from '@/lib/auth-proxy';

export default async function DashboardPage() {
  const auth = await requireAuth(); // Throws redirect if not authenticated
  
  return <div>Welcome, {auth.userName}</div>;
}
```

### In Server Actions

```typescript
// app/actions.ts
'use server';

import { requireAuth } from '@/lib/auth-proxy';

export async function createContract(formData: FormData) {
  const auth = await requireAuth();
  
  // Use auth.userId, auth.userRole, etc.
  // ...
}
```

### Role-Based Access

```typescript
import { requireRole } from '@/lib/auth-proxy';

export default async function AdminPage() {
  const auth = await requireRole('super-admin'); // Throws redirect if not admin
  
  return <div>Admin Dashboard</div>;
}
```

## Migration from Middleware

### Before (Heavy Middleware)
```typescript
// middleware.ts - BAD for Next.js 16 (deprecated)
export default auth((req) => {
  // Complex auth logic
  // Role checks
  // Route permissions
  // Multiple redirects
});
```

### After (Minimal Proxy + Auth Proxy)
```typescript
// proxy.ts - GOOD for Next.js 16
export const proxy = auth((req) => {
  // Only basic redirects
  // Let route handlers handle detailed checks
});
export default proxy;

// lib/auth-proxy.ts - Auth utilities
export async function requireAuth() { ... }
export async function requireRole(role) { ... }
```

## Benefits

1. **Better Performance**: Middleware runs on every request. Moving logic to route handlers reduces overhead.

2. **More Flexible**: Route handlers can have different auth requirements per route.

3. **Better Error Handling**: Can return proper HTTP status codes in API routes.

4. **Easier Testing**: Auth logic is in functions, not middleware.

5. **Type Safety**: Better TypeScript support in route handlers.

6. **Next.js 16 Best Practice**: Aligns with recommended patterns.

## Route Protection Strategy

### Public Routes
- No protection needed
- Examples: `/login`, `/public`

### Protected Routes (Server Components)
```typescript
// app/dashboard/page.tsx
import { requireAuth } from '@/lib/auth-proxy';

export default async function Dashboard() {
  await requireAuth(); // Throws redirect if not authenticated
  return <div>Dashboard</div>;
}
```

### Protected API Routes
```typescript
// app/api/data/route.ts
import { requireAuth } from '@/lib/api-helpers';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;
  // ... handle request
}
```

### Role-Specific Routes
```typescript
// app/admin/page.tsx
import { requireRole } from '@/lib/auth-proxy';

export default async function AdminPage() {
  await requireRole('super-admin');
  return <div>Admin</div>;
}
```

## File Structure

```
lib/
  auth.ts              # NextAuth configuration
  auth-proxy.ts        # Auth utilities (NEW - Next.js 16 pattern)
  api-helpers.ts       # API route helpers (updated)
  rbac.ts             # Role-based access control
  proxy.ts            # Database connection proxy (Neon/Drizzle)

proxy.ts              # Next.js 16 proxy (replaces middleware.ts)
app/
  api/
    **/route.ts       # Route handlers (use auth-proxy)
  **/page.tsx         # Server components (use auth-proxy)
```

## Migration Checklist

- [x] Created `lib/auth-proxy.ts` with auth utilities
- [x] Implemented minimal `proxy.ts` for redirects/access checks
- [x] Updated `lib/api-helpers.ts` to use auth-proxy
- [ ] Update all API routes to use new pattern (if needed)
- [ ] Update server components to use `requireAuth()` (if needed)
- [ ] Test all protected routes

## Notes

- Middleware still handles basic redirects (login/logout)
- Complex auth logic moved to route handlers and server components
- Follows Next.js 16 recommended patterns
- Better performance and flexibility
- Easier to maintain and test
