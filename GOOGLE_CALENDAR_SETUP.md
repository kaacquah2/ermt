# Google Calendar Integration Setup Guide

This guide shows you how to get a Google Calendar refresh token for the calendar integration feature.

> **⚠️ Note**: Calendar integration is **OPTIONAL**. The system works perfectly without it. You can skip this if you don't need calendar features.

---

## 📋 Prerequisites

- A Google account
- Access to [Google Cloud Console](https://console.cloud.google.com/)

---

## 🚀 Step-by-Step Setup

### Step 1: Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click the project dropdown at the top
3. Click **"New Project"**
4. Enter a project name (e.g., "Export Trade Platform")
5. Click **"Create"**
6. Wait for the project to be created, then select it

### Step 2: Enable Google Calendar API

1. In your project, go to **"APIs & Services"** → **"Library"**
2. Search for **"Google Calendar API"**
3. Click on it and click **"Enable"**
4. Wait for the API to be enabled

### Step 3: Create OAuth 2.0 Credentials

1. Go to **"APIs & Services"** → **"Credentials"**
2. Click **"+ CREATE CREDENTIALS"** → **"OAuth client ID"**
3. If prompted, configure the OAuth consent screen:
   - Choose **"External"** (unless you have a Google Workspace)
   - Fill in:
     - App name: "Export Trade Platform"
     - User support email: Your email
     - Developer contact: Your email
   - Click **"Save and Continue"**
   - On "Scopes" page, click **"Save and Continue"**
   - On "Test users" page, add your email, then **"Save and Continue"**
   - Review and **"Back to Dashboard"**

4. Back in Credentials, click **"+ CREATE CREDENTIALS"** → **"OAuth client ID"**
5. Choose **"Web application"** as the application type
6. Give it a name (e.g., "Export Trade Platform Calendar")
7. Under **"Authorized redirect URIs"**, add:
   ```
   http://localhost:3000/api/auth/callback/google
   http://localhost:3000
   ```
8. Click **"Create"**
9. **Copy the Client ID and Client Secret** - you'll need these!

### Step 4: Get the Refresh Token

You have two options:

#### Option A: Using OAuth 2.0 Playground (Easier)

1. Go to [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/)
2. Click the gear icon (⚙️) in the top right
3. Check **"Use your own OAuth credentials"**
4. Enter your **Client ID** and **Client Secret** from Step 3
5. In the left panel, find **"Calendar API v3"**
6. Select the scopes you need:
   - `https://www.googleapis.com/auth/calendar` (Full access)
   - `https://www.googleapis.com/auth/calendar.events` (Events only)
7. Click **"Authorize APIs"**
8. Sign in with your Google account
9. Click **"Allow"** to grant permissions
10. Click **"Exchange authorization code for tokens"**
11. **Copy the "Refresh token"** - this is what you need!

#### Option B: Using a Simple Node.js Script (More Control)

Create a file `get-refresh-token.js`:

```javascript
const { google } = require('googleapis');
const readline = require('readline');

const CLIENT_ID = 'YOUR_CLIENT_ID_HERE';
const CLIENT_SECRET = 'YOUR_CLIENT_SECRET_HERE';
const REDIRECT_URI = 'http://localhost:3000/api/auth/callback/google';

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

const scopes = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events'
];

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: scopes,
});

console.log('Authorize this app by visiting this url:', authUrl);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter the code from that page here: ', (code) => {
  rl.close();
  oauth2Client.getToken(code, (err, token) => {
    if (err) return console.error('Error retrieving access token', err);
    console.log('Refresh Token:', token.refresh_token);
    console.log('\nFull token object:', JSON.stringify(token, null, 2));
  });
});
```

Run it:
```bash
npm install googleapis
node get-refresh-token.js
```

Follow the prompts to get your refresh token.

---

## 📝 Configure Your .env.local

Once you have all the values, add them to your `.env.local`:

```env
# Calendar Integration (Optional)
CALENDAR_PROVIDER=google
GOOGLE_CALENDAR_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret
GOOGLE_CALENDAR_REFRESH_TOKEN=your-refresh-token-here
CALENDAR_ID=primary
```

---

## ✅ Testing

After configuration, test the calendar integration:

1. Create a contract with a ship date
2. The system should create a calendar event (if integration is enabled)
3. Check your Google Calendar to see the event

---

## 🔒 Security Notes

- **Never commit** your refresh token to version control
- Keep your Client Secret secure
- Refresh tokens don't expire (unless revoked)
- You can revoke tokens in [Google Account Security](https://myaccount.google.com/security)

---

## 🆘 Troubleshooting

### "Invalid Grant" Error
- Refresh token may have been revoked
- Generate a new refresh token
- Make sure you're using the correct Client ID/Secret

### "Access Denied" Error
- Check that Google Calendar API is enabled
- Verify OAuth consent screen is configured
- Make sure your email is added as a test user

### Calendar Events Not Creating
- Check that refresh token is valid
- Verify CALENDAR_ID is set correctly (usually "primary")
- Check console logs for errors

---

## 🎓 For Students

**You can skip this entirely!** The calendar integration is optional. The system works perfectly without it. Only set this up if:
- You specifically need calendar features
- Your project requires calendar integration
- You want to demonstrate full integration capabilities

---

## 📚 Alternative: Use Mock Calendar

If you don't want to set up Google Calendar, the system will:
- Generate iCal format events (can be downloaded)
- Work without any calendar provider
- Still provide calendar functionality in a different format

---

**Need Help?** Check the main [INTEGRATIONS_SETUP.md](./INTEGRATIONS_SETUP.md) guide or the [INTEGRATION_ARCHITECTURE.md](./INTEGRATION_ARCHITECTURE.md) for more details.
