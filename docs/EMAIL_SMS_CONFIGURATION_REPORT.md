# Email & SMS Configuration Report
**Current status as of 2026-12-13**

## Summary of Changes Made

### 1. Brevo API Email Support ✅
Implemented `BrevoEmailService.java` to support Brevo (formerly Sendinblue) transactional email API as the primary email delivery method, with SMTP as a fallback.

**Files created:**
- `backend/src/main/java/com/handygrid/apiv1/BrevoEmailService.java`
- `backend/src/main/java/com/handygrid/apiv1/HubtelSmsService.java`

**Files updated:**
- `backend/src/main/java/com/handygrid/apiv1/EmailOtpService.java` - Now uses BrevoEmailService first, then falls back to SMTP
- `backend/src/main/java/com/handygrid/apiv1/SmsOtpSender.java` - Added Hubtel SMS support
- `backend/src/main/resources/application.yml` - Added Brevo and Hubtel configuration
- `backend/src/main/resources/application-local.yml` - Added Brevo config for local development
- `backend/.env.example` - Updated with correct environment variable names
- `backend/.env` - Updated with Hubtel as default SMS provider
- `run-dev.ps1` - Added prompts for Brevo API key and Hubtel SMS option

### 2. Hubtel SMS Support ✅ (Recommended for Ghana)
Added Hubtel Messaging SMS provider as the recommended option for Ghana-focused deployments.

**Hubtel Credentials Required:**
- `HUBTEL_CUSTOMER_ID` - Your Hubtel customer ID
- `HUBTEL_API_KEY` - Your Hubtel API key
- `HUBTEL_SENDER_ID` - Approved sender name (default: "Hubtel")

### 3. Environment Variable Naming Fixed ✅
Fixed inconsistency where frontend `.env.local` used `HELLIO_API_TOKEN` but the backend expected `HELLIO_API_KEY`.

## Current Configuration Status

| Component | Status | Details |
|-----------|--------|---------|
| Email configuration | **Implemented** | Brevo API service complete; SMTP fallback available. Requires `BREVTO_API_KEY` and `BREVTO_SENDER_EMAIL` to be set in `.env`. |
| SMS configuration | **Implemented** | Hubtel (recommended), Hellio, Africa's Talking, Twilio all supported. Current config uses Hubtel as default. |
| API credentials | Available | Keys are present in configuration files (test/placeholder values). |
| Registration | Working correctly | Returns 409 when email exists, 201 for new registrations. |
| Frontend mock configuration | Updated | MSW mocks are opt-in; live backend requests are default. |

## Outrostanding Work

### 1. Configure Email Provider ⚠️
**Action Required:** Configure real email credentials in `.env` file.

**Option A: Brevo API (Recommended)**
```bash
# Copy backend/.env.example to backend/.env and edit:
BREVTO_API_KEY=your-real-brevo-api-key
BREVTO_SENDER_EMAIL=noreply@yourdomain.com
```

**Option B: SMTP (Fallback)**
```bash
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-app-password
MAIL_FROM=your-email@gmail.com
```

### 2. Configure Hubtel SMS (Recommended for Ghana) ⚠️
**Action Required:** Obtain credentials from Hubtel Dashboard (https://dashboard.hubtel.com)

```bash
SMS_PROVIDER=hubtel
HUBTEL_CUSTOMER_ID=your-customer-id
HUBTEL_API_KEY=your-api-key
HUBTEL_SENDER_ID=Hubtel  # or your approved sender ID
```

### 3. Alternative SMS Providers (Optional)
If you prefer other providers:

**Hellio Messaging:**
```bash
SMS_PROVIDER=hellio
HELLIO_API_KEY=your-real-hellio-api-key
HELLIO_SENDER_ID=Hellio
```

**Africa's Talking:**
```bash
SMS_PROVIDER=africastalking
AT_USERNAME=sandbox
AT_API_KEY=your-api-key
AT_SENDER_ID=your-sender-id
```

**Twilio:**
```bash
SMS_PROVIDER=twilio
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_FROM_NUMBER=your-twilio-number
```

### 4. HTTP 409 Registration Conflict
The 409 CONFLICT response is **expected behavior** when attempting to register with an email that already exists in the system.

**Diagnostic steps:**
1. Check if you're using an email that was already registered
2. Verify the frontend shows the correct error message: "This email already has an account."
3. Use the "Sign in instead" link to log in with an existing account

**If 409 occurs for a NEW email**, this could indicate:
- A race condition with concurrent registration attempts
- Duplicate email detection issue in a specific edge case

### 5. Test Complete Registration Flow
After configuring email/SMS credentials, test the complete flow:

**Expected Flow:**
1. Register new account → Returns 201 with PENDING status
2. Receive verification code via email or SMS
3. Enter code on verification screen → Returns 204, redirects to login
4. Login with verified account → Returns 200 with access token

## Health Check Endpoint
After starting the backend, check configuration status:

```bash
curl http://localhost:8080/api/v1/health
```

Expected response:
```json
{
  "status": "ok",
  "service": "handygrid-backend",
  "mailConfigured": true,
  "smsConfigured": true,
  "otpLogCodes": false
}
```

## Development Server Startup

For local testing with real email/SMS delivery:

```powershell
cd backend
.\run-dev.ps1
```

The script will prompt for:
- Gmail SMTP credentials (for email)
- Hubtel or Hellio SMS provider (for SMS)
- Brevo API key (optional, for email via API)

## Docker Deployment

The project includes Docker configuration for full stack deployment:

```bash
# Start all services
docker compose up -d --build

# Check service status
docker compose ps

# Verify health endpoint
curl http://localhost/api/v1/health
```

## Next Steps

1. **Configure `.env` file** with real credentials (copy from `.env.example`)
2. **Start backend** using `./run-dev.ps1` or `gradlew bootRun`
3. **Verify health endpoint** shows `mailConfigured: true` and `smsConfigured: true`
4. **Test registration flow** with a real email and phone number
5. **Verify code delivery** in email inbox and SMS messages