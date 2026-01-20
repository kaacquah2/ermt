# API Keys Quick Reference

Quick reference for all required environment variables for production deployment.

---

## 🔴 Critical (Required for Production)

```env
# Database
DATABASE_URL=postgresql://user:password@host.neon.tech/dbname?sslmode=require

# Authentication
NEXTAUTH_URL=https://yourdomain.com
NEXTAUTH_SECRET=generate-with-openssl-rand-base64-32

# Application
NEXT_PUBLIC_BASE_URL=https://yourdomain.com
NODE_ENV=production
```

---

## 🟡 Important (Required for Full Functionality)

```env
# Email (Gmail SMTP)
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-16-char-app-password

# Get app password: https://myaccount.google.com/apppasswords
# Requires 2-Step Verification enabled
```

---

## 🟢 Optional (Enhance Features)

```env
# Shipping API
SHIPPING_API_KEY=your-shipping-api-key
SHIPPING_API_URL=https://api.shipping-provider.com

# Payment Gateway
PAYMENT_GATEWAY_API_KEY=your-api-key
PAYMENT_GATEWAY_SECRET=your-secret
PAYMENT_GATEWAY_URL=https://api.payment-provider.com

# Government Portal
GOVERNMENT_PORTAL_API_KEY=your-government-api-key
GOVERNMENT_PORTAL_URL=https://api.gov.example.com

# Calendar (Optional)
CALENDAR_PROVIDER=google
GOOGLE_CALENDAR_CLIENT_ID=your-client-id
GOOGLE_CALENDAR_CLIENT_SECRET=your-secret
GOOGLE_CALENDAR_REFRESH_TOKEN=your-refresh-token
CALENDAR_ID=primary
```

---

## 📝 Setup Steps

1. **Copy template**: Copy `ENV_EXAMPLE.txt` to `.env.local`
2. **Fill in values**: Replace placeholders with actual credentials
3. **Generate secrets**: Use `openssl rand -base64 32` for `NEXTAUTH_SECRET`
4. **Test**: Verify each integration works
5. **Deploy**: Set variables in your hosting provider

---

## 🔒 Security Reminders

- ✅ Never commit `.env.local` to version control
- ✅ Use different keys for dev/staging/production
- ✅ Rotate API keys regularly
- ✅ Use HTTPS for all API communications
- ✅ Grant minimum required permissions

---

## 📚 Full Documentation

For detailed setup instructions, see:
- **[PRODUCTION_API_KEYS_SETUP.md](./PRODUCTION_API_KEYS_SETUP.md)** - Complete setup guide
- **[INTEGRATIONS_SETUP.md](./INTEGRATIONS_SETUP.md)** - Integration-specific guides

---

## 🧪 Testing

All integrations work in **mock mode** without credentials:
- Development: Mock responses logged to console
- Production: Requires real API keys

---

**Quick Generate Commands**:

```bash
# Generate NEXTAUTH_SECRET
openssl rand -base64 32

# Or using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
