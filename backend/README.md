# HandyGrid

HandyGrid is a multi-role local service marketplace web application connecting customers with verified local service providers across three portals: **Customer**, **Service Provider**, and **Administrator**.

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Java 21, Spring Boot, Gradle Wrapper (`./gradlew`), Spring Security + JWT, Spring Data JPA (Hibernate), WebSocket / STOMP, Springdoc OpenAPI |
| **Database & Migrations** | MySQL 8 (`handygrid_db`), Flyway |
| **Frontend** | React (JavaScript), React Router, Bootstrap 5, Axios/Fetch, STOMP / SockJS |
| **External Integrations (Planned)** | Paystack (payments), Cloudinary (media), Google Maps / Routes (location & ETAs) |
| **Tooling & Infrastructure** | Docker (`docker-compose.yml`), Git & GitHub |

## Project Structure

```text
handygrid/
├── docs/                  # Blueprint documents, SQL baseline, architecture & API docs
├── backend/               # Spring Boot modular monolith (Gradle + Java 21)
├── frontend/              # React (JavaScript) + Bootstrap 5 web app
├── docker-compose.yml     # Local MySQL 8 container configuration
├── .env.example           # Template environment variables
└── README.md
```

## Local Setup

### Instant Preview for Teammates (No Node.js or Terminal Required)

After pulling the latest changes in **GitHub Desktop**:
1. Open the `handygrid` folder in File Explorer / Finder.
2. Double-click **[`Open-HandyGrid-Website.html`](./Open-HandyGrid-Website.html)** (or `frontend/dist/index.html`).
3. The full multi-page HandyGrid website opens immediately in your browser — with all pages, navigation, search, filters, images, icons, and Dark Blue / White themes working out of the box.

*(Whenever a developer edits code inside `frontend/src/`, run `npm run build` inside `frontend/` before committing so `Open-HandyGrid-Website.html` stays updated for the team.)*

### Full Developer Setup

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd handygrid
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in local credentials:
   ```bash
   cp .env.example .env
   ```
3. **Start MySQL 8 via Docker**
   ```bash
   docker compose up -d
   ```
4. **Backend (Spring Boot + Gradle Wrapper)**
   ```bash
   cd backend
   ./gradlew bootRun   # On Windows: gradlew.bat bootRun
   ```
5. **Frontend (React + Bootstrap 5)**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Team Module Ownership (10-Member Split)

| Member | Primary Ownership | Key Paths |
| --- | --- | --- |
| **Member 1** | Foundation, Integration, Notifications & Admin Coordination | `backend/.../config/`, `common/`, `notification/`, `admin/` |
| **Member 2** | Frontend Design System, Common Components & Layouts | `frontend/src/components/common/`, `layouts/`, `styles/` |
| **Member 3** | Customer Portal & Auth Pages (UI) | `frontend/src/pages/customer/`, `frontend/src/pages/auth/` |
| **Member 4** | Service Provider Portal (UI) | `frontend/src/pages/provider/` |
| **Member 5** | Administrator Portal (UI) | `frontend/src/pages/admin/` |
| **Member 6** | Authentication, JWT, User Profiles & Roles | `backend/.../auth/`, `user/`, `frontend/src/pages/auth/` |
| **Member 7** | Providers, Categories, Services, Search, Availability & Location | `backend/.../provider/`, `category/`, `service/`, `search/`, `availability/`, `location/` |
| **Member 8** | Bookings, Availability, Payments, Wallet & Commissions | `backend/.../booking/`, `availability/`, `payment/`, `wallet/`, `commission/` |
| **Member 9** | Messaging, Audio Calls (Signaling), Location, Work Tracking & Notifications | `backend/.../messaging/`, `calling/`, `location/`, `tracking/`, `notification/` |
| **Member 10** | Payments, Wallet, Commissions & Flyway Database Migrations *(with DB/DevOps support)* | `backend/.../payment/`, `wallet/`, `commission/`, `backend/src/main/resources/db/migration/` |
| **Shared** | Reviews & Admin Dispute / Moderation Extensions | `backend/.../review/`, `admin/` |

