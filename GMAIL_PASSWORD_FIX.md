# Gmail App Password Format Fix

## ⚠️ Issue Found

Your Gmail App Password has **spaces** in it:
```
GMAIL_APP_PASSWORD=<YOUR_GMAIL_APP_PASSWORD_WITH_SPACES>
```

Gmail displays app passwords with spaces for readability, but **you should remove the spaces** when using them in environment variables.

---

## ✅ Correct Format

Your app password should be **16 characters without spaces**:

```
GMAIL_APP_PASSWORD=<YOUR_GMAIL_APP_PASSWORD_NO_SPACES>
```

---

## 🔧 How to Fix

### Option 1: Remove Spaces Manually

Your current password: `<YOUR_GMAIL_APP_PASSWORD_WITH_SPACES>`

Remove all spaces: `<YOUR_GMAIL_APP_PASSWORD_NO_SPACES>`

Update your `.env.local`:
```env
GMAIL_USER=<YOUR_GMAIL_USER>
GMAIL_APP_PASSWORD=<YOUR_GMAIL_APP_PASSWORD_NO_SPACES>
```

### Option 2: Get a New App Password

If you're not sure, generate a new one:

1. Go to [Google App Passwords](https://myaccount.google.com/apppasswords)
2. Generate a new app password for "Mail"
3. Copy it **without spaces** (or remove spaces manually)
4. Update your `.env.local`

---

## 🧪 How to Test

After fixing, test if your email credentials work:

### Method 1: Test via API

Create a test file `test-email.js`:

```javascript
require('dotenv').config({ path: '.env.local' });
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

transporter.verify((error, success) => {
  if (error) {
    console.error('❌ Email configuration error:', error.message);
  } else {
    console.log('✅ Email configuration is correct!');
    console.log('Server is ready to send emails');
  }
});
```

Run it:
```bash
npm install dotenv nodemailer
node test-email.js
```

### Method 2: Test in Your App

1. Restart your development server
2. Try sending an email (e.g., create an invoice and send it)
3. Check the console for errors

---

## 📝 Complete .env.local (Fixed)

```env
GMAIL_USER=<YOUR_GMAIL_USER>
GMAIL_APP_PASSWORD=<YOUR_GMAIL_APP_PASSWORD_NO_SPACES>

CALENDAR_PROVIDER=google
GOOGLE_CALENDAR_CLIENT_ID=<YOUR_GOOGLE_OAUTH_CLIENT_ID>
GOOGLE_CALENDAR_CLIENT_SECRET=<YOUR_GOOGLE_OAUTH_CLIENT_SECRET>
GOOGLE_CALENDAR_REFRESH_TOKEN=<YOUR_REFRESH_TOKEN>
CALENDAR_ID=primary
```

---

## ⚠️ Common Errors

### "Invalid login"
- **Cause**: Spaces in password or wrong password
- **Fix**: Remove spaces from app password

### "Less secure app access"
- **Cause**: Using regular password instead of app password
- **Fix**: Generate a new app password

### "2-Step Verification not enabled"
- **Cause**: App passwords require 2-Step Verification
- **Fix**: Enable 2-Step Verification in Google Account Security

---

## ✅ Verification Checklist

- [ ] App password has **no spaces** (16 characters)
- [ ] 2-Step Verification is enabled on Google Account
- [ ] Using App Password (not regular password)
- [ ] Email address is correct
- [ ] Restarted development server after changes

---

**After fixing, your email integration should work!** 📧
