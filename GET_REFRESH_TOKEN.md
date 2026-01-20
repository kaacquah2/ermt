# Quick Guide: Get Google Calendar Refresh Token

You already have:
- ✅ Client ID: `<YOUR_GOOGLE_OAUTH_CLIENT_ID>`
- ✅ Client Secret: `<YOUR_GOOGLE_OAUTH_CLIENT_SECRET>`
- ❌ Need: Refresh Token

---

## 🚀 Easiest Method: OAuth 2.0 Playground

### Step 1: Open OAuth Playground
Go to: https://developers.google.com/oauthplayground/

### Step 2: Configure Your Credentials
1. Click the **gear icon (⚙️)** in the top right corner
2. Check the box: **"Use your own OAuth credentials"**
3. Enter your credentials:
   - **OAuth Client ID**: `<YOUR_GOOGLE_OAUTH_CLIENT_ID>`
   - **OAuth Client secret**: `<YOUR_GOOGLE_OAUTH_CLIENT_SECRET>`
4. Click **"Close"**

### Step 3: Select Calendar Scopes
1. In the left panel, scroll down to find **"Calendar API v3"**
2. Check these scopes:
   - ✅ `https://www.googleapis.com/auth/calendar` (Full access)
   - ✅ `https://www.googleapis.com/auth/calendar.events` (Events only)
3. Click **"Authorize APIs"** button

### Step 4: Authorize Access
1. You'll be redirected to Google sign-in
2. Sign in with your Google account (elsablankson5252@gmail.com)
3. You'll see a warning about "Google hasn't verified this app" - click **"Advanced"**
4. Click **"Go to Export Trade Platform (unsafe)"** (or similar)
5. Click **"Allow"** to grant permissions

### Step 5: Exchange for Tokens
1. You'll be redirected back to OAuth Playground
2. Click **"Exchange authorization code for tokens"** button
3. You'll see a JSON response with tokens
4. **Copy the "refresh_token"** value - this is what you need!

### Step 6: Update Your .env.local
Replace line 7 with your actual refresh token:

```env
GOOGLE_CALENDAR_REFRESH_TOKEN=1//your-actual-refresh-token-here
```

---

## 📝 Example Response

After Step 5, you'll see something like:

```json
{
  "access_token": "ya29.a0...",
  "refresh_token": "1//0g...your-refresh-token-here...",
  "scope": "https://www.googleapis.com/auth/calendar",
  "token_type": "Bearer",
  "expires_in": 3599
}
```

**Copy the `refresh_token` value** (the long string starting with `1//`)

---

## ⚠️ Important Notes

1. **Refresh tokens are long** - make sure you copy the entire token
2. **They start with `1//`** - this is normal
3. **Never share your refresh token** - it's like a password
4. **Refresh tokens don't expire** (unless revoked)

---

## 🆘 Troubleshooting

### "Invalid Client" Error
- Double-check your Client ID and Secret
- Make sure there are no extra spaces

### "Access Denied" Error
- Make sure Google Calendar API is enabled in your Google Cloud project
- Check that OAuth consent screen is configured

### Can't Find Refresh Token
- Make sure you clicked "Exchange authorization code for tokens"
- Refresh tokens only appear after the exchange step
- If you only see `access_token`, you may need to add `access_type=offline` (but Playground should handle this)

---

## ✅ After Setup

Once you have the refresh token, your `.env.local` should look like:

```env
GMAIL_USER=<YOUR_GMAIL_USER>
GMAIL_APP_PASSWORD=<YOUR_GMAIL_APP_PASSWORD>

CALENDAR_PROVIDER=google
GOOGLE_CALENDAR_CLIENT_ID=<YOUR_GOOGLE_OAUTH_CLIENT_ID>
GOOGLE_CALENDAR_CLIENT_SECRET=<YOUR_GOOGLE_OAUTH_CLIENT_SECRET>
GOOGLE_CALENDAR_REFRESH_TOKEN=1//your-actual-refresh-token-here
CALENDAR_ID=primary
```

Then restart your development server for changes to take effect!

---

**That's it!** You should now have a working Google Calendar integration. 🎉
