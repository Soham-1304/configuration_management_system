# Configuration Management System
## System Design & Implementation Documentation
**Dynamic Configuration | Versioning | Real-Time Updates | Environment Support**

| Field | Details |
| :--- | :--- |
| **Project Title** | Distributed Configuration Management System |
| **Your Name** | Soham Satish Karandikar |
| **Roll Number** | 150096724093 |
| **Batch / Section** | Mark Zuckerberg |
| **Submission Date** | 6 May , 2026 |
| **GitHub Repo** | ____________________________________ |
| **Demo URL (if any)** | ____________________________________ |

---

## Table of Contents
- [S1 Project Overview & Problem Statement](#s1-project-overview--problem-statement)
- [S2 High-Level Design (HLD)](#s2-high-level-design-hld)
- [S3 Low-Level Design (LLD) & APIs](#s3-low-level-design-lld--apis)
- [S4 Database Schema](#s4-database-schema)
- [S5 Phase 1 — Project Setup & Infrastructure](#s5-phase-1--project-setup--infrastructure)
- [S6 Phase 2 — Core Backend (Config Store + APIs)](#s6-phase-2--core-backend-config-store--apis)
- [S7 Phase 3 — Versioning & Rollback](#s7-phase-3--versioning--rollback)
- [S8 Phase 4 — Notification Service](#s8-phase-4--notification-service)
- [S9 Phase 5 — Admin Dashboard](#s9-phase-5--admin-dashboard)
- [S10 Testing & Demo Walkthrough](#s10-testing--demo-walkthrough)
- [S11 Trade-offs & Design Decisions](#s11-trade-offs--design-decisions)
- [Appendix A — File / Folder Structure](#appendix-a--file--folder-structure)
- [Appendix B — Deliverables Checklist](#appendix-b--deliverables-checklist)

---

## S1 Project Overview & Problem Statement

### 1.1 Problem Statement
Modern distributed systems require configuration to change at runtime without service restarts. Hard-coded or file-based config leads to downtime, inconsistency, and manual errors across environments. This project builds a centralized Config Management System similar to Spring Cloud Config / HashiCorp Consul.

### 1.2 Objectives
* Store and retrieve key-value configs centrally
* Support dev / staging / prod environments
* Version every change and enable rollback
* Push real-time updates to subscribed services (WebSocket / SSE)
* Provide an Admin Dashboard to manage and monitor config

### 1.3 Tech Stack
| Layer | Technology / Choice |
| :--- | :--- |
| **Backend Runtime** | Node.js + Express (or Python + FastAPI — fill yours) |
| **Config Store (DB)** | SQLite (prototype) -> PostgreSQL (production) |
| **Cache** | In-memory Map (prototype) -> Redis (production) |
| **Notification** | WebSocket (ws library) / Server-Sent Events |
| **Frontend / Dashboard**| React + Vite (or plain HTML — fill yours) |
| **Containerisation** | Docker + Docker Compose |
| **Version Control** | Git + GitHub |

---

## S2 High-Level Design (HLD)

### 2.1 Architecture Overview
*(Paste or embed your architecture diagram here - draw.io / Excalidraw / Lucidchart)*

> **[Screenshot: Architecture Diagram — Client -> API Gateway -> Config Service -> Store -> Cache -> Notification]** <- paste here

### 2.2 Component Responsibilities
| Component | Responsibility |
| :--- | :--- |
| **Client Services** | Fetch config on startup; listen for push updates |
| **API Gateway** | Route requests; handle auth (optional) |
| **Config Service** | Core business logic — CRUD, versioning, rollback |
| **Config Store (DB)** | Persist all config entries + version history |
| **Cache Layer** | In-memory fast reads; invalidated on update |
| **Notification Service**| Broadcast config change events via WebSocket/SSE |
| **Admin Dashboard** | UI for admins to view, update, and rollback configs |

### 2.3 Data Flow (Step-by-Step)
1. Admin updates a config key via Dashboard
2. Config Service stores new value with incremented version number
3. Notification Service broadcasts update event to all connected clients (WebSocket)
4. Client services receive the event and fetch the updated config
5. Cache is invalidated and refreshed
6. Application applies new config — no restart needed

---

## S3 Low-Level Design (LLD) & API Reference

### 3.1 Key Naming Convention
* **Key Format:** `service_name.environment.key_name`
* **Example:** `payment-service.prod.db_url`

### 3.2 API Endpoints
| Endpoint | Method | Request Params | Response / Notes |
| :--- | :--- | :--- | :--- |
| `/config` | GET | `?service=xyz&env=prod` | Returns latest config JSON for given service+env |
| `/config` | POST | `{ service, env, key, value }` | Creates or updates a config entry; increments version |
| `/config/versions` | GET | `?service=xyz&env=prod` | Returns full version history array |
| `/config/rollback` | POST | `{ service, env, version }` | Reverts to specified version |
| `/config/diff` | GET | `?service=xyz&env=prod&v1=2&v2=3`| Shows diff between two versions |
| `/subscribe` | WS | `?service=xyz&env=prod` | WebSocket — receives push on config change |
| `/health` | GET | — | Returns `{ status: ok, uptime, version }` |

### 3.3 Sequence Flow — Config Update
*(Paste your sequence diagram here - Admin -> Service -> Store -> Notify -> Client)*

> **[Screenshot: Sequence Diagram — Update flow from Admin to Config Service to Client notification]** <- paste here

### 3.4 Caching Strategy
* **On read:** check in-memory cache first -> if miss, read from DB and populate cache
* **On write:** update DB -> increment version -> invalidate cache key -> broadcast event
* **Cache TTL:** 60 seconds (configurable) to handle missed updates

---

## S4 Database Schema

### 4.1 `configs` Table
| Column | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `config_id` | INT | PK, AUTO_INCREMENT | Unique row identifier |
| `service_name` | VARCHAR(100) | NOT NULL | Name of the owning service |
| `environment` | VARCHAR(20) | NOT NULL | dev \| staging \| prod |
| `key` | VARCHAR(200) | NOT NULL | Config key (dot-notation allowed) |
| `value` | TEXT | NOT NULL | Config value (plain text or JSON string) |
| `version` | INT | NOT NULL, DEFAULT 1 | Monotonically increasing version number |
| `is_active` | BOOLEAN | DEFAULT TRUE | FALSE for superseded versions |
| `updated_by` | VARCHAR(100) | NULLABLE | Admin/user who made the change |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Timestamp of the change |

### 4.2 Indexes
* **UNIQUE INDEX** on `(service_name, environment, key)` WHERE `is_active = TRUE`
* **INDEX** on `(service_name, environment)` — for fast fetch-all-config queries

### 4.3 ER Diagram
> **[Screenshot: ER Diagram — configs table with indexes and sample rows]** <- paste here

---

## S5 Phase 1 — Project Setup & Infrastructure

### 5.1 Repository Structure
**GitHub Repo:** https://github.com/YOUR_USERNAME/config-management-system

> **[Screenshot: GitHub repository — root folder structure visible]** <- paste here

### 5.2 Local Environment Setup
* Node.js v18+ (or Python 3.10+) installed
* SQLite / PostgreSQL installed and running
* Docker + Docker Compose installed (if containerised)
* `npm install` / `pip install -r requirements.txt` run successfully

> **[Screenshot: Terminal — npm install or pip install completing without errors]** <- paste here

### 5.3 Environment Variables (`.env`)
> **Note:** Never commit your `.env` file — add it to `.gitignore`

List the environment variables your app uses:
* `PORT` — Server port (default 3000)
* `DB_PATH` — SQLite file path / PostgreSQL connection string
* `JWT_SECRET` — (if auth is implemented)
* `WS_PORT` — WebSocket server port
* `NODE_ENV` — development | production

---

## S6 Phase 2 — Core Backend (Config Store + APIs)

### 6.1 Config Storage Logic
Describe how you store a new config entry or update an existing one:
1. On `POST /config`: check if key exists for `(service, env)`
2. If exists: set `is_active = FALSE` on old row, insert new row with `version+1`
3. If new: insert with `version = 1`, `is_active = TRUE`

> **[Screenshot: Code — configService.js upsertConfig() function]** <- paste here

### 6.2 Config Fetch Logic
Explain your `GET /config` flow:
1. Check in-memory cache for key `service.env`
2. On cache miss: query DB for all rows `WHERE service_name=? AND environment=? AND is_active=TRUE`
3. Return as JSON, populate cache

> **[Screenshot: Code — configService.js getConfig() function]** <- paste here

### 6.3 API Running — Proof
> **[Screenshot: Postman / curl — GET /config?service=payment&env=prod returning JSON response]** <- paste here
> **[Screenshot: Postman / curl — POST /config creating a new entry (200 OK response shown)]** <- paste here

---

## S7 Phase 3 — Versioning & Rollback

### 7.1 How Versioning Works
* Every write increments the version counter for that `(service, env, key)` tuple
* Old rows are kept in the DB with `is_active = FALSE` (full audit trail)
* `GET /config/versions` returns the complete history array sorted by version DESC

### 7.2 Rollback Logic
* `POST /config/rollback` accepts `{ service, env, version }`
* Finds the target version row -> sets it as `is_active = TRUE`
* Sets the current active row to `is_active = FALSE`
* Triggers notification so connected clients get the rolled-back value

> **[Screenshot: GET /config/versions response — showing version array with timestamps]** <- paste here
> **[Screenshot: POST /config/rollback — before & after config value shown in API response]** <- paste here

---

## S8 Phase 4 — Notification Service

### 8.1 Push vs Pull Decision
* **Choice:** WebSocket (Push) — lower latency, no polling overhead, ideal for prototype

### 8.2 How It Works
* On server start: initialise WebSocket server alongside HTTP server
* Clients connect via `WS /subscribe?service=xyz&env=prod`
* Server maintains a map: `topic -> Set of WebSocket clients`
* On config update: broadcast `{ event: CONFIG_UPDATED, key, value, version }` to all subscribers of that topic

> **[Screenshot: Code — notificationService.js broadcast() function]** <- paste here

### 8.3 Client Receiving Update (Live Demo Screenshot)
> **[Screenshot: Terminal / Browser console — client receiving CONFIG_UPDATED event WITHOUT restarting the service]** <- paste here

### 8.4 Fallback: Polling
If WebSocket is unavailable, clients can poll `GET /config` every N seconds. The version field in the response allows clients to detect changes without transferring full config each time.

---

## S9 Phase 5 — Admin Dashboard

### 9.1 Dashboard Features
* View all configs grouped by service and environment
* Create / update a config key inline
* View version history for any key
* One-click rollback to any previous version
* Live notification panel showing real-time update events

### 9.2 Dashboard Screenshots
> **[Screenshot: Admin Dashboard — Main config list view (all services & environments)]** <- paste here
> **[Screenshot: Admin Dashboard — Editing a config value inline]** <- paste here
> **[Screenshot: Admin Dashboard — Version history panel for a specific key]** <- paste here
> **[Screenshot: Admin Dashboard — Real-time notification toast appearing after a config update]** <- paste here

---

## S10 Testing & Demo Walkthrough

### 10.1 End-to-End Demo Flow
This is the sequence you should reproduce in your live demo:

| Step | Action | Expected Outcome |
| :--- | :--- | :--- |
| **1** | Start server | Server running on port 3000, DB initialised |
| **2** | Connect mock client | WS connection established, client subscribed to payment.prod |
| **3** | `POST /config` | Insert payment.prod.db_timeout = 30 -> version 1 |
| **4** | `GET /config` | Returns `{ db_timeout: '30' }` — served from cache |
| **5** | Update via Dashboard | Change db_timeout = 60 -> version 2 created |
| **6** | Observe client terminal | Client receives `CONFIG_UPDATED` event instantly — no restart |
| **7** | `GET /config/versions` | Returns history: v1=30, v2=60 |
| **8** | `POST /config/rollback` | Rollback to v1 -> client gets another push, value back to 30 |

### 10.2 Performance Note
Config fetch latency (local): measure with: `time curl http://localhost:3000/config?service=payment&env=prod`
Target: < 50ms for cached reads, < 100ms for DB reads

> **[Screenshot: curl response with timing — showing fetch latency under 50ms]** <- paste here

---

## S11 Trade-offs & Design Decisions

| Decision | Option Chosen | Why / What was traded off |
| :--- | :--- | :--- |
| **Config Store** | SQLite (prototype) | Zero setup; would use PostgreSQL/etcd at scale for distributed access |
| **Update Strategy** | Push (WebSocket) | Faster propagation vs Pull (polling) which is simpler but adds latency |
| **Consistency Model**| Eventual Consistency | Acceptable for config; avoids distributed lock complexity |
| **Cache** | In-memory Map | Simple for prototype; Redis needed for multi-instance deployments |
| **Auth** | Skipped / Basic | Prototype focus; prod needs JWT + RBAC per service |
| **Versioning** | Soft-delete rows | Full audit trail; trade-off is DB growth over time |

### 11.1 What I Would Add With More Time
* Redis for distributed caching across multiple Config Service instances
* etcd or Consul as the underlying KV store for true HA
* JWT-based access control — each service gets a token scoped to its namespace
* Encrypted storage for sensitive values (database passwords, API keys)
* Metrics dashboard — cache hit rate, p99 fetch latency, update frequency

---

## Appendix A — File / Folder Structure
Your project should follow this structure. Fill in the actual filenames where noted:

```text
config-management-system/    # Root — README.md lives here
├── server/                  # Backend source code
│   ├── index.js             # Entry point — starts HTTP + WebSocket servers
│   ├── routes/              # GET /config, POST /config, versions, rollback
│   │   └── config.routes.js
│   ├── services/
│   │   ├── configService.js # Upsert, fetch, version logic
│   │   └── notificationService.js # WebSocket broadcast logic
│   ├── db/
│   │   ├── init.js          # Creates tables on startup
│   │   └── queries.js       # SQL query functions
│   └── cache/
│       └── inMemoryCache.js # Simple Map-based cache
├── client/                  # Admin dashboard (React / plain HTML)
├── mock-client/
│   └── subscriber.js        # Simulates a service connecting via WebSocket
├── docker-compose.yml       # Runs server + (optional) Redis
├── Dockerfile               # Container definition for server
├── .env.example             # Env variable template (no secrets)
└── README.md                # Setup + run instructions