# HandyGrid System Architecture

> **Owner:** Member 1 (Foundation / Integration) & Team  
> **Status:** Placeholder — populate from `HandyGrid_Blueprint.docx` and `HandyGrid_Project_Proposal_and_Development_Plan.docx`.

## Overview

- **Architectural Style:** Modular Monolith (Spring Boot backend + React/Bootstrap 5 SPA frontend).
- **Portals:** Customer, Service Provider, Administrator.
- **Core Modules:** `auth`, `user`, `provider`, `category`, `service`, `search`, `booking`, `availability`, `messaging`, `calling`, `location`, `tracking`, `payment`, `wallet`, `commission`, `review`, `notification`, `admin`.
- **Real-Time Communication:** WebSocket / STOMP for live messaging, WebRTC audio call signaling, and booking/location tracking updates.

