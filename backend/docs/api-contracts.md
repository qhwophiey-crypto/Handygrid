# HandyGrid API Contracts

> **Owner:** Member 1 (Integration) & Module Owners (Members 6–10)  
> **Status:** Active — Authentication & User Profile endpoints implemented and aligned with the React frontend and `HandyGrid_Backend_Implementation_Plan.docx`.

## Conventions

- **Base Prefix:** `/api`
- **Response Wrapper:** `ApiResponse<T>` (`success`, `message`, `data`, `errors`)
- **OpenAPI / Swagger UI:** Configured via `OpenApiConfig.java` (`/swagger-ui.html`)
- **WebSocket / STOMP Endpoint:** `/ws` (configured in `WebSocketConfig.java`)

---

## 1. Authentication & Users (`com.handygrid.auth`, `com.handygrid.user`)

### `POST /api/auth/register` (alias: `POST /api/auth/signup`)
Registers a new Customer or Service Provider account and returns a JWT session.

**Request Body (supports both Frontend UI fields and Implementation Plan fields):**
```json
{
  "fullName": "Kofi Boateng",
  "email": "kofi.boateng@example.com",
  "phone": "0240000000",
  "password": "StrongPassword123",
  "role": "customer",
  "locality": "Windy Ridge, Takoradi"
}
```
*(Note: `password` and `phone` are optional when submitted from the quick frontend registration form; when `password` is provided, BCrypt password verification is enforced on login.)*

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "accessToken": "<jwt-access-token>",
    "token": "<jwt-access-token>",
    "refreshToken": "<jwt-refresh-token>",
    "tokenType": "Bearer",
    "expiresIn": 86400,
    "user": {
      "id": 1,
      "publicId": "8f14e45f-ceea-467a-a8f1-4e45fceea67a",
      "uid": "usr_8f14e45fceea467aa8f14e45fceea67a",
      "email": "kofi.boateng@example.com",
      "phone": "0240000000",
      "firstName": "Kofi",
      "lastName": "Boateng",
      "fullName": "Kofi Boateng",
      "displayName": "Kofi Boateng",
      "role": "customer",
      "roles": ["CUSTOMER"],
      "locality": "Windy Ridge, Takoradi",
      "accountStatus": "ACTIVE"
    }
  }
}
```

### `POST /api/auth/login`
Authenticates an existing user and issues an access token and refresh token session.

**Request Body:**
```json
{
  "email": "kofi.boateng@example.com",
  "password": "StrongPassword123"
}
```

### `POST /api/auth/logout`
Revokes the active access token (`Authorization: Bearer <token>`) and invalidates the user's refresh token session in `user_sessions`.

**Request Body (optional):**
```json
{
  "refreshToken": "<jwt-refresh-token>"
}
```

### `POST /api/auth/refresh`
Rotates a valid refresh token and issues a new `accessToken` and `refreshToken`.

**Request Body:**
```json
{
  "refreshToken": "<jwt-refresh-token>"
}
```

### `GET /api/users/me`
Returns the authenticated user's profile (`Authorization: Bearer <accessToken>`).

### `PUT /api/users/me`
Updates the authenticated user's profile (`fullName`, `firstName`, `lastName`, `phone`, `locality`, `profileImageUrl`).
