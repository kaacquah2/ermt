# Gmail Integration - How It's Used in the System

## Overview
The system uses **Gmail SMTP** via `nodemailer` to send email notifications for various business events. Gmail is used as the email service provider, not for reading emails.

## 🔧 Setup Required

### Environment Variables
```env
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-16-character-app-password
```

### How to Get Gmail App Password
1. **Enable 2-Step Verification** on your Google Account
   - Go to [Google Account Security](https://myaccount.google.com/security)
   - Enable 2-Step Verification

2. **Generate App Password**
   - Go to [App Passwords](https://myaccount.google.com/apppasswords)
   - Select "Mail" as the app
   - Select your device
   - Click "Generate"
   - Copy the 16-character password (format: `xxxx xxxx xxxx xxxx`)
   - **Remove spaces** when adding to `.env` file

⚠️ **Important**: Use App Password, NOT your regular Gmail password!

## 📧 Where Gmail is Used

### 1. **Invoice Emails** ✅ (Currently Active)
**Location**: `app/api/invoices/[id]/send/route.ts`

When an invoice is sent to a buyer:
- Uses `sendInvoiceEmail()` from `lib/email.ts`
- Sends email with invoice details, amount, due date
- Includes link to view invoice in the platform

**Example Usage**:
```typescript
await sendInvoiceEmail(
  invoice.invoiceNumber,
  buyer.email,
  invoice.amount,
  invoice.currency || 'USD',
  invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'
);
```

### 2. **Contract Approval Emails** ✅ (Active)
**Location**: `app/api/contracts/[id]/approve/route.ts` and `app/api/contracts/[id]/reject/route.ts`

When a contract is approved or rejected:
- Uses `sendContractApprovalEmail()` from `lib/email.ts`
- Sends email to contract creator
- Includes approval/rejection status and comments

**Automatically triggered when**:
- Contract approval is submitted
- Contract rejection is submitted

### 3. **Shipment Update Emails** ✅ (Active)
**Location**: `app/api/shipments/[id]/route.ts`

When shipment status changes:
- Uses `sendShipmentUpdateEmail()` from `lib/email.ts`
- Sends email to buyer
- Includes shipment number, status, and current location

**Automatically triggered when**:
- Shipment status is updated via PATCH request

### 4. **KYC Status Emails** ✅ (Active)
**Location**: `app/api/buyers/[id]/kyc/route.ts`

When KYC status is updated:
- Uses `sendKYCStatusEmail()` from `lib/email.ts`
- Sends email to buyer's user account
- Includes KYC status and notes

**Automatically triggered when**:
- KYC status is updated (approved/rejected/pending)

### 5. **Password Reset Emails** ✅ (Active)
**Location**: `app/api/auth/password-reset/request/route.ts`

When user requests password reset:
- Uses `sendEmail()` from `lib/email.ts`
- Sends email with reset link
- Link expires in 1 hour

**Automatically triggered when**:
- User requests password reset via `/api/auth/password-reset/request`

### 6. **Email Verification** ✅ (Active)
**Location**: `app/api/auth/verify-email/route.ts`

When user requests email verification:
- Uses `sendEmail()` from `lib/email.ts`
- Sends email with verification link
- Link expires in 7 days

**Automatically triggered when**:
- User requests email verification via `/api/auth/verify-email` with action "request"

### 7. **Generic Email API** ✅ (Active)
**Location**: `app/api/email/send/route.ts`

Generic email sending endpoint:
- Uses `sendEmail()` from `lib/email.ts`
- Supports email templates
- Can send custom emails

**Usage**:
```typescript
POST /api/email/send
{
  "to": "recipient@example.com",
  "subject": "Custom Subject",
  "body": "<p>Custom HTML body</p>",
  "templateId": "invoice-sent", // Optional
  "variables": { ... } // Optional, for templates
}
```

## 🛠️ How It Works

### Core Email Function (`lib/email.ts`)

**Main Function**: `sendEmail(options)`

```typescript
interface EmailOptions {
  to: string | string[]
  subject: string
  html?: string
  text?: string
  from?: string
  cc?: string | string[]
  bcc?: string | string[]
  attachments?: Array<{
    filename: string
    content: string | Buffer
    contentType?: string
  }>
}
```

**Features**:
- ✅ Supports HTML and plain text emails
- ✅ Supports multiple recipients (to, cc, bcc)
- ✅ Supports file attachments
- ✅ Development mode: Logs to console if credentials not set
- ✅ Production mode: Sends via Gmail SMTP

### Development Mode Behavior
If `GMAIL_USER` or `GMAIL_APP_PASSWORD` are not set:
- ✅ **Doesn't throw errors**
- ✅ **Logs email details to console** instead
- ✅ **Returns success** so your app doesn't break

Example console output:
```
📧 Email Notification (Development Mode): {
  to: 'buyer@example.com',
  subject: 'Invoice INV-2025-001 - Payment Due',
  preview: 'Invoice INV-2025-001 for USD 712500 is due on...'
}
```

## 📝 Email Templates

**Location**: `lib/email-templates.ts`

Pre-built templates available:
1. `contract-pending-approval` - Contract needs approval
2. `contract-approved` - Contract was approved
3. `invoice-sent` - Invoice sent to buyer
4. `invoice-overdue` - Invoice is overdue
5. `shipment-update` - Shipment status changed

**Usage**:
```typescript
import { getTemplate, renderTemplate } from '@/lib/email-templates';

const template = getTemplate('invoice-sent');
const rendered = renderTemplate(template, {
  invoiceNumber: 'INV-001',
  buyerName: 'John Doe',
  amount: '1000',
  currency: 'USD',
  dueDate: '2025-01-15',
  invoiceUrl: 'https://app.com/invoices/INV-001'
});

await sendEmail({
  to: buyerEmail,
  subject: rendered.subject,
  html: rendered.body
});
```

## 🔄 Integration Status

| Feature | Status | Location |
|---------|--------|----------|
| Invoice emails | ✅ **Active** | `app/api/invoices/[id]/send/route.ts` |
| Contract approval emails | ✅ **Active** | `app/api/contracts/[id]/approve/route.ts` |
| Contract rejection emails | ✅ **Active** | `app/api/contracts/[id]/reject/route.ts` |
| Shipment update emails | ✅ **Active** | `app/api/shipments/[id]/route.ts` |
| KYC status emails | ✅ **Active** | `app/api/buyers/[id]/kyc/route.ts` |
| Password reset emails | ✅ **Active** | `app/api/auth/password-reset/request/route.ts` |
| Email verification | ✅ **Active** | `app/api/auth/verify-email/route.ts` |
| Generic email API | ✅ **Active** | `app/api/email/send/route.ts` |

## 🚀 How to Enable Email Sending

### Step 1: Set Environment Variables
Add to your `.env.local`:
```env
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx
```

### Step 2: Test Email Sending
All email functions are already integrated! Just set up your Gmail credentials and test:

1. **Test Invoice Email**:
   - Go to `/finance/invoices`
   - Click "Send" on an invoice
   - Check buyer's email inbox

2. **Test Password Reset**:
   - Go to `/auth/forgot-password`
   - Enter email address
   - Check email inbox for reset link

3. **Test Email Verification**:
   - Request email verification from settings
   - Check email inbox for verification link

4. **Test Contract Approval**:
   - Approve or reject a contract
   - Check contract creator's email inbox

5. **Test Shipment Update**:
   - Update shipment status
   - Check buyer's email inbox

6. **Test KYC Status**:
   - Update buyer KYC status
   - Check buyer's email inbox

## ⚠️ Important Notes

1. **Development Mode**: Works without credentials (logs to console)
2. **Production Mode**: Requires Gmail credentials to actually send emails
3. **Error Handling**: Email failures don't break API requests (wrapped in try-catch)
4. **Rate Limits**: Gmail has daily sending limits (500 emails/day for free accounts)
5. **Security**: Never commit `.env` file with credentials

## 🔍 Testing

### Test Invoice Email (Already Working)
1. Go to `/finance/invoices`
2. Click "Send" on an invoice
3. Check buyer's email inbox
4. Email should arrive within seconds

### Test Other Emails
1. Set up Gmail credentials
2. Uncomment email calls in API routes
3. Trigger the action (e.g., reset password)
4. Check email inbox

## 📊 Email Statistics

✅ **All email functions are now integrated and active!**

- ✅ Invoice emails - Sends when invoice is sent to buyer
- ✅ Contract approval emails - Sends when contract is approved/rejected
- ✅ Shipment update emails - Sends when shipment status changes
- ✅ KYC status emails - Sends when KYC status is updated
- ✅ Password reset emails - Sends when user requests password reset
- ✅ Email verification - Sends when user requests email verification
- ✅ Generic email API - Available for custom emails

All emails are wrapped in try-catch blocks, so they won't break your API if Gmail credentials aren't set up. In development mode without credentials, emails are logged to console instead.

## 🎯 Recommendations

1. **Enable password reset emails** - Critical for user experience
2. **Enable email verification** - Important for security
3. **Integrate contract approval emails** - Notify approvers automatically
4. **Integrate shipment updates** - Keep stakeholders informed
5. **Consider email queue** - For high-volume sending (use a service like SendGrid, AWS SES, or Resend)

## 🔄 Alternative Email Services

If you want to use a different email service instead of Gmail:

1. **SendGrid**: Better for high volume, analytics
2. **AWS SES**: Cost-effective for large scale
3. **Resend**: Modern API, great developer experience
4. **Mailgun**: Reliable, good for transactional emails

To switch, modify `lib/email.ts` to use the new service's SMTP or API instead of Gmail.
