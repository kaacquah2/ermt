# Production API Keys & Credentials Setup Guide

This guide provides step-by-step instructions for configuring all external service API keys and credentials required for production deployment.

> **📘 Architecture Note**: The system uses a **Provider Adapter Pattern** with mock and real implementations. This means:
> - ✅ **No API keys needed for development** - System works fully with mock providers
> - ✅ **Production-ready** - Just add API keys to switch to real providers
> - ✅ **Professional architecture** - Industry-standard pattern
> 
> See **[INTEGRATION_ARCHITECTURE.md](./INTEGRATION_ARCHITECTURE.md)** for detailed architecture documentation.

---

## 📋 Quick Checklist

- [ ] Database connection string configured
- [ ] NextAuth secret generated and configured
- [ ] Gmail SMTP credentials configured
- [ ] Shipping API credentials obtained and configured
- [ ] Payment gateway credentials obtained and configured
- [ ] Government portal API credentials obtained and configured
- [ ] Calendar integration credentials (optional)
- [ ] Base URL configured for production

---

## 🔐 Required Environment Variables

### 1. Database Configuration

**Variable**: `DATABASE_URL`

**Description**: PostgreSQL connection string for Neon database

**Setup**:
1. Sign up at [neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string from the dashboard
4. Format: `postgresql://user:password@host.neon.tech/dbname?sslmode=require`

**Example**:
```env
DATABASE_URL=postgresql://user:password@ep-xxx-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require
```

**Required**: ✅ Yes (Critical)

---

### 2. Authentication (NextAuth.js)

**Variables**: 
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`

**Description**: NextAuth.js configuration for session management

**Setup**:

1. **NEXTAUTH_URL**:
   - Development: `http://localhost:3000`
   - Production: `https://yourdomain.com`

2. **NEXTAUTH_SECRET**:
   Generate a secure secret using one of these methods:

   **Using OpenSSL (recommended):**
   ```bash
   openssl rand -base64 32
   ```

   **Using Node.js:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

**Example**:
```env
NEXTAUTH_URL=https://export-platform.com
NEXTAUTH_SECRET=your-generated-secret-key-here
```

**Required**: ✅ Yes (Critical)

---

### 3. Email Service (Gmail SMTP)

**Variables**:
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`

**Description**: Gmail SMTP credentials for sending email notifications

**Setup Steps**:

1. **Enable 2-Step Verification**:
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable 2-Step Verification if not already enabled

2. **Generate App Password**:
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" as the app
   - Select your device
   - Click "Generate"
   - Copy the 16-character password (format: `xxxx xxxx xxxx xxxx`)

3. **Configure**:
   ```env
   GMAIL_USER=your-email@gmail.com
   GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
   ```

**Important Notes**:
- ⚠️ Use App Password, NOT your regular Gmail password
- ⚠️ App passwords are 16 characters (remove spaces when configuring)
- ✅ Works in development mode without credentials (logs to console)
- ✅ Required for production email sending

**Required**: ✅ Yes (for production email notifications)

**Alternative**: You can use other SMTP providers by modifying `lib/email.ts`

---

### 4. Shipping Company API

**Variables**:
- `SHIPPING_API_KEY`
- `SHIPPING_API_URL` (optional)

**Description**: Integration with shipping companies for rates, tracking, and shipment management

**Setup Steps**:

1. **Choose Shipping Provider**:
   - Common options: Maersk, MSC, CMA CGM, Hapag-Lloyd
   - Contact your shipping provider's API support team

2. **Request API Access**:
   - Sign up for API access
   - Request API credentials
   - Get API documentation

3. **Configure**:
   ```env
   SHIPPING_API_KEY=your-shipping-api-key
   SHIPPING_API_URL=https://api.shipping-provider.com
   ```

**API Endpoints Used**:
- `POST /api/integrations/shipping/rates` - Get shipping rates
- `GET /api/integrations/shipping/tracking/[trackingNumber]` - Track shipments

**Important Notes**:
- ✅ Works in mock mode without credentials (development)
- ✅ Required for production shipping integration
- 📝 Update `lib/integrations/shipping.ts` if your provider uses different API format

**Required**: ⚠️ Optional (but recommended for production)

---

### 5. Payment Gateway

**Variables**:
- `PAYMENT_GATEWAY_API_KEY`
- `PAYMENT_GATEWAY_SECRET`
- `PAYMENT_GATEWAY_URL` (optional)

**Description**: Integration with payment gateways for processing payments

**Setup Steps**:

1. **Choose Payment Gateway**:
   - **Stripe**: [stripe.com](https://stripe.com) - Most popular, developer-friendly
   - **PayPal**: [paypal.com](https://paypal.com) - Good for international
   - **Square**: [square.com](https://square.com) - Good for small businesses
   - **Bank-specific**: Contact your bank for API access

2. **Get API Credentials**:
   - Sign up for an account
   - Navigate to API/Developer section
   - Get API keys (test and live keys)
   - **Important**: Use test keys for development, live keys for production

3. **Configure**:
   ```env
   PAYMENT_GATEWAY_API_KEY=your-api-key
   PAYMENT_GATEWAY_SECRET=your-secret-key
   PAYMENT_GATEWAY_URL=https://api.payment-provider.com
   ```

**Example for Stripe**:
```env
PAYMENT_GATEWAY_API_KEY=sk_live_xxxxx
PAYMENT_GATEWAY_SECRET=sk_live_xxxxx
PAYMENT_GATEWAY_URL=https://api.stripe.com
```

**API Endpoints Used**:
- `POST /api/integrations/payment/process` - Process payments

**Important Notes**:
- ✅ Works in mock mode without credentials (development)
- ✅ Required for production payment processing
- ⚠️ Test with sandbox/test credentials before going live
- ⚠️ Set up webhook endpoints for payment status updates
- 📝 Update `lib/integrations/payment-gateway.ts` for provider-specific implementation

**Required**: ⚠️ Optional (but required for payment processing)

---

### 6. Government Portal API

**Variables**:
- `GOVERNMENT_PORTAL_API_KEY`
- `GOVERNMENT_PORTAL_URL` (optional)

**Description**: Integration with government export authority for permit applications

**Setup Steps**:

1. **Contact Export Authority**:
   - Contact your local export authority/government agency
   - Request API access for export permit applications
   - Complete registration process

2. **Get API Credentials**:
   - Receive API key and documentation
   - Understand permit application requirements
   - Review document format requirements

3. **Configure**:
   ```env
   GOVERNMENT_PORTAL_API_KEY=your-government-api-key
   GOVERNMENT_PORTAL_URL=https://api.gov.example.com
   ```

**API Endpoints Used**:
- `POST /api/integrations/government/permits/apply` - Apply for export permit
- `GET /api/integrations/government/permits/[permitId]` - Check permit status

**Important Notes**:
- ✅ Works in mock mode without credentials (development)
- ✅ Required for production permit applications
- 📝 Update `lib/integrations/government-portal.ts` for your government's API format
- ⚠️ Permit applications may require specific document formats

**Required**: ⚠️ Optional (but required for permit applications)

---

### 7. Calendar Integration (Optional)

**Variables**:
- `CALENDAR_PROVIDER`
- `GOOGLE_CALENDAR_CLIENT_ID`
- `GOOGLE_CALENDAR_CLIENT_SECRET`
- `GOOGLE_CALENDAR_REFRESH_TOKEN`
- `CALENDAR_ID`

**Description**: Integration with Google Calendar for managing ship dates and deadlines

**Setup Steps**:

1. **Google Cloud Console Setup**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing
   - Enable Google Calendar API
   - Create OAuth 2.0 credentials (Web application)
   - Set authorized redirect URIs
   - Download credentials

2. **Get OAuth Tokens**:
   - Complete OAuth flow to get refresh token
   - Use OAuth 2.0 Playground or implement OAuth flow

3. **Configure**:
   ```env
   CALENDAR_PROVIDER=google
   GOOGLE_CALENDAR_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret
   GOOGLE_CALENDAR_REFRESH_TOKEN=your-refresh-token
   CALENDAR_ID=primary
   ```

**Important Notes**:
- ✅ Works without credentials (generates iCal format)
- ⚠️ Optional feature
- 📝 Outlook integration planned but not yet implemented

**Required**: ❌ No (Optional)

---

### 8. Application Base URL

**Variable**: `NEXT_PUBLIC_BASE_URL`

**Description**: Base URL for the application (used in emails, links, etc.)

**Setup**:
```env
# Development
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Production
NEXT_PUBLIC_BASE_URL=https://yourdomain.com
```

**Required**: ✅ Yes (for production)

---

## 🚀 Production Deployment Steps

### Step 1: Create `.env.local` File

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```

2. Fill in all required values

### Step 2: Configure Your Hosting Provider

For production deployment, configure environment variables in your hosting provider:

**Vercel**:
1. Go to Project Settings → Environment Variables
2. Add each variable
3. Select environment (Production, Preview, Development)

**Netlify**:
1. Go to Site Settings → Environment Variables
2. Add each variable

**Other Providers**:
- Use your provider's environment variable management
- Ensure variables are set for production environment

### Step 3: Test Each Integration

1. **Database**: Run migrations and verify connection
2. **Email**: Send a test email
3. **Shipping**: Test rate calculation
4. **Payment**: Test with sandbox credentials first
5. **Government Portal**: Test permit application (if applicable)

### Step 4: Security Checklist

- [ ] All secrets are in environment variables (not hardcoded)
- [ ] `.env.local` is in `.gitignore`
- [ ] Production API keys are different from development keys
- [ ] API keys have appropriate permissions/scopes
- [ ] Webhook endpoints are secured
- [ ] HTTPS is enabled for all API communications

---

## 🔒 Security Best Practices

1. **Never Commit Credentials**:
   - ✅ `.env.local` should be in `.gitignore`
   - ✅ Never commit actual API keys to version control
   - ✅ Use `.env.example` as a template only

2. **Use Strong Secrets**:
   - Generate `NEXTAUTH_SECRET` using secure methods
   - Use long, random API keys
   - Rotate keys regularly

3. **Limit API Permissions**:
   - Grant minimum required permissions
   - Use read-only keys where possible
   - Review API key scopes regularly

4. **Monitor API Usage**:
   - Set up alerts for unusual activity
   - Monitor API rate limits
   - Review access logs regularly

5. **Use HTTPS**:
   - All API communications must use HTTPS
   - Verify SSL certificates
   - Use secure connection strings

6. **Environment Separation**:
   - Use different keys for development/staging/production
   - Never use production keys in development
   - Test with sandbox/test credentials first

---

## 🧪 Testing Without Credentials

All integrations work in **mock mode** without credentials:

- **Email**: Logs to console instead of sending
- **Shipping**: Returns mock shipping rates
- **Payment**: Returns mock payment responses
- **Government Portal**: Returns mock permit applications

This allows full development and testing without external services.

---

## 📞 Support & Troubleshooting

### Common Issues

1. **Email Not Sending**:
   - Verify 2-Step Verification is enabled
   - Ensure App Password is used (not regular password)
   - Check Gmail account security settings

2. **API Connection Errors**:
   - Verify API keys are correct
   - Check API URL is correct
   - Ensure network connectivity
   - Review API provider's status page

3. **Payment Gateway Issues**:
   - Verify credentials are for correct environment (test vs live)
   - Check webhook endpoints are accessible
   - Review payment gateway logs

4. **Database Connection Issues**:
   - Verify connection string format
   - Check database is accessible
   - Ensure SSL mode is set correctly

### Getting Help

1. Check integration-specific documentation
2. Review console logs for error messages
3. Test with mock mode first
4. Contact integration provider's support
5. Review API documentation for required fields

---

## 📝 Environment Variable Reference

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `DATABASE_URL` | ✅ Yes | PostgreSQL connection string | - |
| `NEXTAUTH_URL` | ✅ Yes | Application base URL | - |
| `NEXTAUTH_SECRET` | ✅ Yes | NextAuth secret key | - |
| `GMAIL_USER` | ⚠️ Production | Gmail email address | - |
| `GMAIL_APP_PASSWORD` | ⚠️ Production | Gmail app password | - |
| `SHIPPING_API_KEY` | ❌ Optional | Shipping API key | Mock mode |
| `SHIPPING_API_URL` | ❌ Optional | Shipping API URL | Mock URL |
| `PAYMENT_GATEWAY_API_KEY` | ❌ Optional | Payment gateway API key | Mock mode |
| `PAYMENT_GATEWAY_SECRET` | ❌ Optional | Payment gateway secret | Mock mode |
| `PAYMENT_GATEWAY_URL` | ❌ Optional | Payment gateway URL | Mock URL |
| `GOVERNMENT_PORTAL_API_KEY` | ❌ Optional | Government portal API key | Mock mode |
| `GOVERNMENT_PORTAL_URL` | ❌ Optional | Government portal URL | Mock URL |
| `CALENDAR_PROVIDER` | ❌ Optional | Calendar provider | - |
| `GOOGLE_CALENDAR_CLIENT_ID` | ❌ Optional | Google Calendar client ID | - |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | ❌ Optional | Google Calendar secret | - |
| `GOOGLE_CALENDAR_REFRESH_TOKEN` | ❌ Optional | Google Calendar refresh token | - |
| `CALENDAR_ID` | ❌ Optional | Calendar ID | `primary` |
| `NEXT_PUBLIC_BASE_URL` | ✅ Yes | Application base URL | - |
| `NODE_ENV` | ✅ Yes | Node environment | `development` |

---

## ✅ Verification

After configuring all credentials, verify:

1. ✅ Database connection works
2. ✅ Authentication works (login/logout)
3. ✅ Email sending works (send test email)
4. ✅ Shipping API works (get rates)
5. ✅ Payment gateway works (test transaction)
6. ✅ Government portal works (test permit application)

---

**Last Updated**: Current date
**Status**: Ready for production configuration
