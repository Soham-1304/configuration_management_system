# Envio — Distributed Configuration Management System

A centralized, real-time configuration management system for distributed microservices. Built with **Node.js**, **Express**, **SQLite**, **WebSockets**, and a **React** admin dashboard.

> Manage configs across `dev`, `staging`, and `prod` environments — with versioning, instant rollback, and live push updates. No restarts required.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Config CRUD** | Create, read, update configs via REST API |
| **Environment Isolation** | Separate configs for `dev`, `staging`, `prod` |
| **Versioning** | Every change auto-increments the version (append-only audit trail) |
| **One-Click Rollback** | Rollback to any previous version instantly |
| **Real-Time Push** | WebSocket broadcasts config changes to all subscribed services |
| **Polling Fallback** | Automatic HTTP polling if WebSocket drops |
| **In-Memory Cache** | 60-second TTL read-through cache for sub-1ms reads |
| **Admin Dashboard** | React UI to manage configs, view history, monitor events |
| **Dark Mode** | Full light/dark theme support |
| **Containerized** | Docker + Docker Compose for one-command deployment |

---

## 🏗 Architecture

```
┌──────────────┐     HTTP/WS      ┌──────────────────┐
│  Admin UI    │ ◀──────────────▶ │   Config Server   │
│  (React)     │                  │   (Express + WS)   │
└──────────────┘                  └────────┬───────────┘
                                           │
┌──────────────┐     WebSocket    ┌────────┴───────────┐
│  Microservice│ ◀──────────────▶ │   Notification     │
│  (subscriber)│                  │   Service           │
└──────────────┘                  └────────┬───────────┘
                                           │
                                  ┌────────┴───────────┐
                                  │  SQLite + Cache     │
                                  │  (Store Layer)      │
                                  └────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+
- **npm**

### 1. Clone & Install

```bash
git clone https://github.com/Soham-1304/configuration_management_system.git
cd configuration_management_system
npm install
cd client && npm install && cd ..
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Default values in `.env`:
```
PORT=3000
DB_PATH=./configs.db
CACHE_TTL=60
```

### 3. Start the Backend

```bash
npm run dev
```

Server starts on `http://localhost:3000`.

### 4. Start the Admin Dashboard

```bash
cd client
npm run dev
```

Dashboard opens at `http://localhost:5173`.

### 5. Test Real-Time Updates

```bash
node mock-client/subscriber.js
```

This simulates a microservice listening for config changes via WebSocket.

---

## 🐳 Docker

Run the entire stack with one command:

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| Backend API | `http://localhost:3000` |
| Admin Dashboard | `http://localhost:5173` |

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check + uptime |
| `GET` | `/config?service=x&env=y` | Fetch active config (cached) |
| `GET` | `/configs/all` | Fetch all active configs |
| `POST` | `/config` | Create or update a config |
| `GET` | `/config/versions?service=x&env=y&key=z` | Version history |
| `POST` | `/config/rollback` | Rollback to a specific version |
| `GET` | `/config/diff?service=x&env=y&key=z&v1=1&v2=2` | Diff between versions |
| `WS` | `ws://localhost:3000?service=x&env=y` | Subscribe to live updates |

### Example: Create a Config

```bash
curl -X POST http://localhost:3000/config \
  -H "Content-Type: application/json" \
  -d '{"service":"payment","env":"prod","key":"db_timeout","value":"30"}'
```

### Example: Fetch with Cache

```bash
curl "http://localhost:3000/config?service=payment&env=prod" | jq .
# Response includes "source": "cache" or "source": "db"
```

---

## 🧪 Performance

| Metric | Target | Actual |
|--------|--------|--------|
| Cached read latency | < 50ms | **~0.5ms** |
| DB read latency | < 100ms | **~0.5ms** |

---

## 📂 Project Structure

```
configuration_management_system/
├── server/
│   ├── index.js              # Express + WebSocket server
│   └── store/configStore.js   # SQLite + cache logic
├── client/                    # React admin dashboard (Vite)
│   ├── src/App.jsx
│   └── src/index.css
├── mock-client/
│   └── subscriber.js          # WebSocket test client with polling fallback
├── docs/                      # Architecture & ER diagrams
├── Dockerfile                 # Backend container
├── docker-compose.yml         # Full stack orchestration
├── .env.example               # Environment template
└── package.json               # Backend dependencies
```

---

## ⚖️ Design Decisions

| Decision | Choice | Trade-off |
|----------|--------|-----------|
| Config Store | SQLite | Zero setup; PostgreSQL/etcd at scale |
| Push Updates | WebSocket | Lower latency vs polling simplicity |
| Consistency | Eventual | Acceptable for config; avoids distributed locks |
| Cache | In-memory Map | Simple prototype; Redis for multi-instance |
| Versioning | Append-only (soft delete) | Full audit trail; DB growth over time |
| Rollback | Copy-forward (new version) | Preserves history; connected clients stay in sync |

---

## 👤 Author

**Soham Satish Karandikar**
Roll Number: 150096724093

---

*Built as part of the System Design & Implementation course project.*
