# HandyGrid backend dev launcher with REAL OTP delivery (Gmail SMTP + Hellio SMS).
#
# Secrets are prompted securely and live only in this terminal session's
# environment - never write them into files or commit them.
#
# Usage (PowerShell):
#   powershell -ExecutionPolicy Bypass -File .\run-dev.ps1
#
# Frontend (separate terminal):
#   cd ../frontend
#   $env:HANDYGRID_BACKEND_URL = "http://localhost:8081"
#   npm run dev

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Read-Secret([string]$Prompt) {
  $secure = Read-Host $Prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

Write-Host ''
Write-Host '== HandyGrid dev backend: OTP delivery setup ==' -ForegroundColor Cyan
Write-Host 'Leave a prompt blank to skip that channel (codes then only appear in this console log).'
Write-Host ''

# --- Email (Gmail SMTP, or Laragon Mailpit catcher) ---
$gmail = Read-Host 'Gmail address to send OTP codes from (blank = Mailpit catcher on localhost:1025)'
if ($gmail) {
  $env:MAIL_HOST = 'smtp.gmail.com'
  $env:MAIL_PORT = '587'
  $env:MAIL_USERNAME = $gmail
  $env:MAIL_FROM = $gmail
  $env:MAIL_SMTP_AUTH = 'true'
  $env:MAIL_SMTP_STARTTLS = 'true'
  $plainPassword = Read-Secret 'Gmail App Password (16-char app password, NOT your normal password)'
  $env:MAIL_PASSWORD = $plainPassword -replace '\s', ''
  Write-Host "Email: Gmail SMTP as $gmail (codes go to real inboxes)"
} else {
  $env:MAIL_HOST = 'localhost'
  $env:MAIL_PORT = '1025'
  $env:MAIL_SMTP_AUTH = 'false'
  $env:MAIL_SMTP_STARTTLS = 'false'
  Write-Host 'Email: Laragon Mailpit catcher - read codes at http://127.0.0.1:8025'
}

# --- SMS (Hubtel Messaging - Recommended for Ghana) ---
$hubtelChoice = Read-Host 'Hubtel or Hellio SMS? (h)ubtel or (e)llio or blank to skip'
if ($hubtelChoice -match '^[hH]$') {
  $hubtelId = Read-Host 'Hubtel Customer ID'
  $hubtelKey = Read-Secret 'Hubtel API key'
  if ($hubtelId -and $hubtelKey) {
    $env:SMS_PROVIDER = 'hubtel'
    $env:HUBTEL_CUSTOMER_ID = $hubtelId
    $env:HUBTEL_API_KEY = $hubtelKey
    $senderId = Read-Host 'Hubtel sender ID [Hubtel]'
    if ($senderId) {
      $env:HUBTEL_SENDER_ID = $senderId
    } else {
      $env:HUBTEL_SENDER_ID = 'Hubtel'
    }
    Write-Host "SMS: Hubtel Messaging (sender '$env:HUBTEL_SENDER_ID')"
  }
} elseif ($hubtelChoice -match '^[eE]$') {
  # --- SMS (Hellio Messaging) ---
  $hellioKey = Read-Secret 'Hellio Messaging API key (blank = SMS codes only logged)'
  if ($hellioKey) {
    $env:SMS_PROVIDER = 'hellio'
    $env:HELLIO_API_KEY = $hellioKey
    $senderId = Read-Host 'Hellio sender ID [Hellio]'
    if ($senderId) {
      $env:HELLIO_SENDER_ID = $senderId
    } else {
      $env:HELLIO_SENDER_ID = 'Hellio'
    }
    Write-Host "SMS: Hellio Messaging (sender '$env:HELLIO_SENDER_ID')"
  } else {
    $env:SMS_PROVIDER = ''
    Write-Host 'SMS: not configured (codes logged to this console only)'
  }
} else {
  $env:SMS_PROVIDER = ''
  Write-Host 'SMS: not configured (codes logged to this console only)'
}

# --- Email (Brevo API, optional) ---
$brevoKey = Read-Secret 'Brevo API key for transactional email (blank = SMTP fallback or console logging)'
if ($brevoKey) {
  $env:BREVTO_API_KEY = $brevoKey
  $senderEmail = Read-Host 'Brevo sender email (e.g., noreply@handygrid.com)'
  if ($senderEmail) {
    $env:BREVTO_SENDER_EMAIL = $senderEmail
  }
  Write-Host 'Email: Brevo API enabled'
}

$existing = Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($existing) {
  Write-Host "Stopping existing process on port 8081 (PID $($existing.OwningProcess))..." -ForegroundColor DarkGray
  Stop-Process -Id $existing.OwningProcess -Force
  Start-Sleep -Seconds 2
}

Write-Host ''
Write-Host 'Stopping any stale Gradle daemon so the new env vars take effect...' -ForegroundColor DarkGray
.\gradlew.bat --stop | Out-Null

Write-Host 'Starting backend on http://localhost:8081 (local profile, seeded demo data)...' -ForegroundColor Cyan
Write-Host 'Frontend in a separate terminal: cd ../frontend; set HANDYGRID_BACKEND_URL=http://localhost:8081; npm run dev' -ForegroundColor Cyan
Write-Host 'Check delivery wiring anytime: curl http://localhost:8081/api/v1/health' -ForegroundColor DarkGray
Write-Host ''

.\gradlew.bat bootRun --args="--spring.profiles.active=local --server.port=8081"
