# Setup Guide - Neon Database & Authentication

This guide will help you set up the Neon database and authentication for your Next.js 16 application.

## Prerequisites

- Node.js 18+ installed
- A Neon database account (sign up at [neon.tech](https://neon.tech))

## Step 1: Create a Neon Database

1. Go to [neon.tech](https://neon.tech) and sign up/login
2. Create a new project
3. Copy your connection string (it will look like: `postgresql://user:password@host.neon.tech/dbname?sslmode=require`)

## Step 2: Set Up Environment Variables

1. Create a `.env.local` file in the root of your project
2. Add the following variables:

```env
# Database
DATABASE_URL=postgresql://user:password@host.neon.tech/dbname?sslmode=require

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key-here

# Node Environment
NODE_ENV=development
```

### Generating NEXTAUTH_SECRET

You can generate a secure secret using one of these methods:

**Using OpenSSL (recommended):**
```bash
openssl rand -base64 32
```

**Using Node.js:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Step 3: Run Database Migrations

1. Generate the database schema:
```bash
npm run db:generate
```

2. Push the schema to your Neon database:
```bash
npm run db:push
```

Alternatively, you can use Drizzle Studio to view and manage your database:
```bash
npm run db:studio
```

## Step 4: Seed the Database (Optional)

To create a default admin user, you can run the seed script. First, create a script in `package.json`:

```json
"scripts": {
  "db:seed": "tsx lib/db/migrations/seed.ts"
}
```

Then install tsx and run:
```bash
npm install -D tsx
npm run db:seed
```

**Default Admin Credentials:**
- Email: `admin@example.com`
- Password: `admin123`

⚠️ **Important:** Change the default password after first login!

## Step 5: Start the Development Server

```bash
npm run dev
```

Visit `http://localhost:3000` and you should be redirected to `/login` if not authenticated.

## Project Structure

```
lib/
  proxy.ts              # Neon database connection proxy
  auth.ts               # NextAuth.js configuration
  db/
    schema.ts           # Drizzle ORM schema definitions
    index.ts            # Database exports
    migrations/         # Database migration files
      seed.ts           # Database seeding script

app/
  api/
    auth/
      [...nextauth]/    # NextAuth.js API routes
        route.ts
  login/                # Login page
    page.tsx
    layout.tsx

middleware.ts           # Next.js middleware for route protection
drizzle.config.ts       # Drizzle Kit configuration
types/
  next-auth.d.ts        # TypeScript definitions for NextAuth
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run db:generate` - Generate database migrations
- `npm run db:push` - Push schema changes to database
- `npm run db:studio` - Open Drizzle Studio (database GUI)

## Authentication Features

- ✅ Credentials-based authentication
- ✅ JWT session management
- ✅ Protected routes via middleware
- ✅ User roles (user, admin, buyer, producer)
- ✅ Password hashing with bcryptjs

## Database Schema

The application includes the following tables:
- `users` - User accounts
- `accounts` - OAuth provider accounts (for future use)
- `sessions` - User sessions
- `verification_tokens` - Email verification tokens

## Troubleshooting

### Database Connection Issues

- Ensure your `DATABASE_URL` is correct
- Check that your Neon database is active
- Verify SSL mode is set to `require` in the connection string

### Authentication Not Working

- Verify `NEXTAUTH_SECRET` is set and is at least 32 characters
- Check that `NEXTAUTH_URL` matches your application URL
- Ensure the database migrations have been run

### TypeScript Errors

- Run `npm install` to ensure all dependencies are installed
- Check that `types/next-auth.d.ts` is properly configured

## Next Steps

- Customize user roles and permissions
- Add OAuth providers (Google, GitHub, etc.)
- Implement email verification
- Add password reset functionality
- Set up user registration
