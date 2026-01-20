# Integrations Setup Guide

This document provides instructions for setting up the various integrations in the Export Trade Platform.

## Email Service (Gmail)

The platform uses Gmail SMTP for sending email notifications.

### Setup Steps

1. **Enable 2-Step Verification** on your Google Account
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable 2-Step Verification if not already enabled

2. **Generate App Password**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" as the app
   - Select your device
   - Click "Generate"
   - Copy the 16-character password

3. **Configure Environment Variables**
   Add to your `.env.local` file:
   ```env
   GMAIL_USER=your-email@gmail.com
   GMAIL_APP_PASSWORD=your-16-character-app-password
   ```

4. **Test Email Sending**
   - Send an invoice to test email functionality
   - Check logs for any errors

### Notes
- In development mode without credentials, emails are logged to console
- The app password is different from your regular Gmail password
- Never commit your app password to version control

---

## Shipping Company API Integration

Integrates with shipping companies to get rates, create shipments, and track packages.

### Setup Steps

1. **Get API Credentials** from your shipping company
   - Contact your shipping provider (e.g., Maersk, MSC, etc.)
   - Request API access credentials

2. **Configure Environment Variables**
   ```env
   SHIPPING_API_KEY=your-shipping-api-key
   SHIPPING_API_URL=https://api.shipping-provider.com
   ```

3. **API Endpoints**
   - `POST /api/integrations/shipping/rates` - Get shipping rates
   - `GET /api/integrations/shipping/tracking/[trackingNumber]` - Track shipment

### Notes
- Without API credentials, the system uses mock data for development
- Mock responses are logged to console

---

## Payment Gateway Integration

Integrates with payment gateways to process payments, verify transactions, and handle refunds.

### Setup Steps

1. **Choose Payment Gateway**
   - Common options: Stripe, PayPal, Square, or bank-specific gateways
   - Sign up for an account and get API credentials

2. **Configure Environment Variables**
   ```env
   PAYMENT_GATEWAY_API_KEY=your-api-key
   PAYMENT_GATEWAY_SECRET=your-secret-key
   PAYMENT_GATEWAY_URL=https://api.payment-provider.com
   ```

3. **API Endpoints**
   - `POST /api/integrations/payment/process` - Process a payment
   - Implement webhook handlers for payment status updates

### Notes
- Without API credentials, the system uses mock data for development
- Ensure webhook endpoints are properly secured
- Test with sandbox/test credentials before going live

---

## Government Portal Integration

Integrates with government portals to apply for export permits and check permit status.

### Setup Steps

1. **Register with Government Portal**
   - Contact your local export authority
   - Register for API access
   - Get API credentials

2. **Configure Environment Variables**
   ```env
   GOVERNMENT_PORTAL_API_KEY=your-government-api-key
   GOVERNMENT_PORTAL_URL=https://api.gov.example.com
   ```

3. **API Endpoints**
   - `POST /api/integrations/government/permits/apply` - Apply for export permit
   - `GET /api/integrations/government/permits/[permitId]` - Check permit status

### Notes
- Without API credentials, the system uses mock data for development
- Permit applications may require specific document formats
- Review government requirements before applying

---

## Calendar Integration

Integrates with calendar services (Google Calendar, Outlook) to manage ship dates and deadlines.

### Setup Steps

1. **For Google Calendar:**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing
   - Enable Google Calendar API
   - Create OAuth 2.0 credentials
   - Get Client ID, Client Secret, and Refresh Token

2. **Configure Environment Variables**
   ```env
   CALENDAR_PROVIDER=google
   GOOGLE_CALENDAR_CLIENT_ID=your-client-id
   GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret
   GOOGLE_CALENDAR_REFRESH_TOKEN=your-refresh-token
   CALENDAR_ID=primary
   ```

3. **API Endpoints**
   - `POST /api/integrations/calendar/events` - Create calendar event

### Notes
- Without credentials, the system generates iCal format events
- Google Calendar requires OAuth 2.0 setup
- Outlook integration is planned but not yet implemented

---

## Testing Integrations

### Development Mode
- All integrations work in mock mode without credentials
- Mock responses are logged to console
- This allows development and testing without external services

### Production Mode
- Ensure all environment variables are set
- Test each integration with real credentials
- Monitor logs for any errors
- Set up webhooks where applicable

**📘 For detailed production setup instructions, see [PRODUCTION_API_KEYS_SETUP.md](./PRODUCTION_API_KEYS_SETUP.md)**

---

## Security Best Practices

1. **Never commit credentials** to version control
2. **Use environment variables** for all sensitive data
3. **Rotate API keys** regularly
4. **Use HTTPS** for all API communications
5. **Implement rate limiting** for API endpoints
6. **Monitor API usage** for unusual activity
7. **Keep dependencies updated** for security patches

---

## Troubleshooting

### Email Not Sending
- Verify Gmail credentials are correct
- Check that 2-Step Verification is enabled
- Ensure app password is valid (not regular password)
- Check console logs for error messages

### Shipping API Errors
- Verify API key is valid
- Check API URL is correct
- Ensure network connectivity
- Review API documentation for required fields

### Payment Gateway Issues
- Verify credentials are correct
- Check webhook endpoints are accessible
- Ensure SSL certificates are valid
- Review payment gateway logs

### Calendar Integration Problems
- Verify OAuth credentials
- Check refresh token is valid
- Ensure Calendar API is enabled
- Review Google Cloud Console for errors

---

## Support

For issues with integrations:
1. Check the console logs for error messages
2. Verify environment variables are set correctly
3. Test with mock mode first
4. Review integration-specific documentation
5. Contact the integration provider's support if needed
