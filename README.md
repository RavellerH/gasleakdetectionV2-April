# 🔥 Gas Leak Detection System — v0.15

> **AI-powered multi-refinery gas leak monitoring platform** for oil & gas refineries (RU2–RU7).
> Real-time sensor dashboard · Interactive map · Network topology · Event log · Analytics

**Operators and supervisors:** start with the [User Guide](docs/user-guide/USER-GUIDE.md).

![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/Backend-NestJS-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015-000000?logo=next.js&logoColor=white)
![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)

---

## Overview

A full-stack IoT monitoring platform that aggregates gas sensor data from edge firmware nodes across 6 oil & gas refinery units. The system uses an on-device AI model to classify gas leak events in real time — replacing raw PPM readings with actionable `confidence`, `aiClass`, and `riskLevel` metrics surfaced directly in the dashboard.

**Key capabilities:**
- 🗺️ **Interactive map** — live sensor positions plotted per refinery unit (Mapbox GL JS)
- 📊 **Real-time dashboard** — risk-level indicators, trend charts, and event timeline
- 🔗 **Network topology view** — visualize edge node connectivity
- 📋 **Event log** — filterable history of detected leak events with AI classification
- 🤖 **AI inference** — edge-side confidence scoring and risk classification (no raw PPM)
- 🔐 **Auth** — role-based access, default admin account for demo

---

## Quick Start

### Requirements
- **Node.js LTS** — download from [https://nodejs.org](https://nodejs.org) (click the LTS button, run the installer, keep all defaults)
- That's it. No database, no Docker, no other installs needed.

### Run the app

**Windows:**
1. Download / clone this repository
2. **Double-click `start.bat`**
3. Wait for the setup to finish (first run: ~2 minutes)
4. Open your browser at **http://localhost:3000**

**Mac / Linux:**
1. Download / clone this repository
2. Open a terminal in the project folder and run `./start.sh`
3. Wait for the setup to finish (first run: ~2 minutes)
4. Open your browser at **http://localhost:3000**

Run the same script again any time to restart — it checks for updates first, then skips setup and launches straight away. The script also checks your internet connection and PC specs before setting up. See the [Usage Guide](./Documentation/Usage-Guide.md) for details.

```
Login:    admin@gld.com
Password: admin
```

> `start.bat` handles everything automatically:  
> installs packages → creates config → sets up database → loads demo data → starts servers

---

## Tech Stack

| Layer | Stack |
|-------|-------|
| Backend API | Node.js · NestJS · GraphQL · Prisma ORM |
| Database | SQLite (file-based, zero install) |
| Frontend | Next.js 15 · Mapbox GL JS · Recharts |
| Edge Firmware | C++ (ESP32 / embedded) |
| AI / Inference | On-device classification → `aiClass`, `confidence`, `riskLevel` |
| Map | Mapbox (50,000 free tile loads/month) |

---

## Refinery Units Covered

| Unit | Location |
|------|----------|
| RU2 | Dumai, Riau |
| RU3 | Plaju, Palembang |
| RU4 | Cilacap, Central Java |
| RU5 | Balikpapan, East Kalimantan |
| RU6 | Balongan, Indramayu |
| RU7 | Kasim, Sorong Regency |

---

## Monorepo Structure

```
apps/
  backend/         NestJS GraphQL API       (port 4000)
  frontend/        Next.js dashboard        (port 3000)
  ru-frontend/     RU-local dashboard       (port 3002 in development)
  gateway/         VPS multi-RU aggregator  (port 4100)
edge firmware/
  src/             C++ firmware for ESP32 edge nodes
Documentation/     Design docs and study notes
memory/            Project context / agent memory notes
presentation/      Slide deck assets
```

---

## Stopping the App

Press **Ctrl+C** in the terminal window that opened, or simply close it.

## Restarting After First Setup

Double-click `start.bat` again — it skips the first-time setup and goes straight to launching.

---

## Manual Dev Commands (Optional)

```bash
npm install           # install all dependencies
npm run dev           # start both servers together
npm run dev:backend   # backend only
npm run dev:frontend  # frontend only
npm run verify        # generate Prisma clients, type-check, and build every app
```

## Prepared RU/VPS/HQ Topology

The production target is six independent RU sites (RU2-RU7), one minimal VPS
aggregator, and a read-only HQ frontend:

```text
PertaminaGLD hardware -> RU MQTT/Node-RED -> apps/backend (one per RU)
    -> VPN gatewayPull -> apps/gateway + PostgreSQL on VPS
    -> VPN GraphQL -> apps/frontend on the HQ Windows computer
```

The VPS and HQ deployment files are preparation only; no production install has
been performed. Start with
[`memory/PRE_INSTALLATION_HANDOFF_2026-08-05.md`](./memory/PRE_INSTALLATION_HANDOFF_2026-08-05.md),
which records the authoritative architecture, completed work, validation, risks,
and remaining installation prerequisites. Use `docker-compose.vps.yml` for the
VPS. `docker-compose.dev.yml` is retained only as a historical artifact and is
not deployable in its current form.

To reset demo data:
```bash
cd apps/backend
node prisma/seed.js
```

---

## License

Internal / research project — Pertamina refinery monitoring use case.
