# 🏛️ NagarSeva — Event-Driven Public Complaint Management System

A production-ready, event-driven microservices system for routing citizen complaints to government departments via RabbitMQ.

---

## 🏗️ Architecture Overview

```
Citizen Portal (3000)
       │
       ▼  HTTP POST
Citizen Service ──► RabbitMQ ──► fire_queue      ──► Fire Service      (3001)
                              ├─► police_queue    ──► Police Service    (3002)
                              ├─► power_queue     ──► Power Service     (3003)
                              ├─► flood_queue     ──► Flood Service     (3004)
                              ├─► hospital_queue  ──► Hospital Service  (3005)
                              └─► agriculture_queue► Agriculture Service(3006)

Government Dashboard (3007) ──► REST polls all 6 department services
```

---

## 📁 Project Structure

```
complaint-system/
├── docker-compose.yml
├── README.md
├── citizen-service/
│   ├── Dockerfile
│   ├── backend/
│   │   ├── server.js          # Express + RabbitMQ producer
│   │   ├── rabbitmq.js        # AMQP connection & publish
│   │   ├── package.json
│   │   └── models/
│   │       └── complaint.js   # Mongoose schema
│   └── frontend/
│       └── index.html         # Citizen complaint form UI
│
├── fire-service/              # (same structure for police, power, flood, hospital, agriculture)
│   ├── Dockerfile
│   ├── backend/
│   │   ├── server.js          # Express + RabbitMQ consumer
│   │   ├── rabbitmq.js        # AMQP consumer
│   │   ├── package.json
│   │   └── models/
│   │       └── complaint.js
│   └── frontend/
│       └── index.html         # Department dashboard UI
│
└── government-service/
    ├── Dockerfile
    ├── backend/
    │   ├── server.js          # Aggregator - fetches from all departments
    │   └── package.json
    └── frontend/
        └── index.html         # Government monitoring dashboard
```

---

## 🚀 Quick Start

### Prerequisites
- Docker Desktop (or Docker + Docker Compose)
- Ports 3000–3007, 5672, 15672, 27017–27023 available

### Run the System

```bash
# Clone / unzip the project
cd complaint-system

# Build and start all services
docker-compose up --build

# Or run in background
docker-compose up --build -d
```

First startup takes ~2–3 minutes to pull images and build. RabbitMQ needs to fully initialize before services connect (auto-retry is built in).

---

## 🌐 Service URLs

| Service              | URL                        | Description                   |
|----------------------|----------------------------|-------------------------------|
| 🏛️ Citizen Portal    | http://localhost:3000       | Submit complaints              |
| 🔥 Fire Department   | http://localhost:3001       | Fire complaint dashboard       |
| 👮 Police Department | http://localhost:3002       | Police complaint dashboard     |
| ⚡ Power Department  | http://localhost:3003       | Power complaint dashboard      |
| 🌊 Flood Department  | http://localhost:3004       | Flood complaint dashboard      |
| 🏥 Hospital Dept     | http://localhost:3005       | Hospital complaint dashboard   |
| 🌾 Agriculture Dept  | http://localhost:3006       | Agriculture complaint dashboard|
| 🏛️ Government Portal | http://localhost:3007       | Aggregated monitoring dashboard|
| 🐰 RabbitMQ UI       | http://localhost:15672      | admin / admin123               |

---

## 📋 API Reference

### Citizen Service (`:3000`)
| Method | Route          | Description                    |
|--------|----------------|--------------------------------|
| POST   | `/complaints`  | Submit a complaint (publishes to RabbitMQ) |
| GET    | `/complaints`  | Get all submitted complaints   |

**POST /complaints body:**
```json
{
  "name": "Ramesh Kumar",
  "location": "MG Road, Bangalore",
  "description": "Transformer sparking near bus stop",
  "category": "power"
}
```
Categories: `fire` | `police` | `power` | `flood` | `hospital` | `agriculture`

### Department Services (`:3001`–`:3006`)
| Method | Route              | Description              |
|--------|--------------------|--------------------------|
| GET    | `/complaints`      | Get department complaints |
| GET    | `/complaints/:id`  | Get single complaint      |
| PUT    | `/complaints/:id`  | Update complaint status   |

**PUT /complaints/:id body:**
```json
{ "status": "In Progress" }
```
Statuses: `Pending` | `In Progress` | `Completed`

### Government Service (`:3007`)
| Method | Route              | Description                    |
|--------|--------------------|--------------------------------|
| GET    | `/api/complaints`  | Aggregated complaints + stats  |
| GET    | `/api/departments` | Department health check        |

---

## 🔄 Event Flow (Step by Step)

1. **Citizen** fills form at `http://localhost:3000` and submits
2. **citizen-service** saves to MongoDB (`citizendb`) and publishes JSON to RabbitMQ queue (e.g. `power_queue`)
3. **RabbitMQ** holds the message durably until the department consumer processes it
4. **Department service** (e.g. power-service) receives message, saves to its own MongoDB (`powerdb`)
5. **Department officer** visits `http://localhost:3003`, sees the complaint, updates status
6. **Government portal** at `http://localhost:3007` fetches live data from all 6 department REST APIs and shows merged dashboard — refreshes every 15 seconds automatically

---

## 🛑 Stop the System

```bash
# Stop all services
docker-compose down

# Stop and remove all data volumes
docker-compose down -v
```

---

## 🔧 Troubleshooting

**Services fail to start:**
```bash
# RabbitMQ needs time. Check logs:
docker logs rabbitmq
docker logs citizen-service

# Restart a specific service after RabbitMQ is ready:
docker-compose restart citizen-service
```

**Port conflicts:**
Edit `docker-compose.yml` and change the host port (left side of `:`).

**View logs:**
```bash
docker-compose logs -f fire-service
docker-compose logs -f government-service
```

**RabbitMQ management UI:**
- URL: http://localhost:15672
- Username: `admin`
- Password: `admin123`
- View queues: `fire_queue`, `police_queue`, etc.

---

## 🧩 Technology Stack

| Layer        | Technology                     |
|--------------|-------------------------------|
| Runtime      | Node.js 18 (Alpine)           |
| Framework    | Express.js 4                  |
| Message Queue| RabbitMQ 3 (amqplib)         |
| Database     | MongoDB 6 (Mongoose)          |
| Frontend     | Vanilla HTML/CSS/JS           |
| Container    | Docker + Docker Compose       |
| Fonts        | Sora + JetBrains Mono (Google)|

---

## ✅ Production Features

- **Durable queues** — messages survive RabbitMQ restarts
- **Persistent messages** — `{ persistent: true }` on publish
- **Auto-reconnect** — all services retry RabbitMQ/MongoDB on failure
- **Idempotent consumers** — `originalId` dedup prevents duplicate DB entries
- **CORS enabled** — cross-origin calls work between services
- **Health-based depends_on** — Docker waits for RabbitMQ before starting producers
- **Per-service MongoDB** — full data isolation between departments
- **Live dashboard** — government portal auto-refreshes every 15 seconds
- **Timeout handling** — government service uses 5s fetch timeout per department
