# Staff Shift & Attendance Backend (Stage 1: Backend Foundation)

Production-ready REST API backend built for **Zari & Loom**, a D2C ethnic-wear e-commerce brand managing staff shifts, store/warehouse attendance, overtime policies, and monthly payroll CSV exports.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express 5
- **Database & ORM:** SQLite (default for instant local setup) / PostgreSQL-ready via Prisma ORM (`prisma/schema.prisma`)
- **Authentication & Security:** JWT (`jsonwebtoken`), password hashing (`bcryptjs`), `helmet`, `cors`
- **Validation:** Zod (`src/middleware/validate.js`)
- **Testing:** Vitest + Supertest (unit & integration), Playwright Test (`@playwright/test`) for end-to-end API journey tests

---

## Modular Folder Structure

```text
task-1-staff-shift-attendance-backend/
├── .env.example
├── .gitignore
├── package.json
├── playwright.config.js
├── vitest.config.js
├── README.md
├── docs/
│   └── er-diagram.md                 # Mermaid ER diagram ready for image export
├── prisma/
│   ├── schema.prisma                 # Normalized relational schema
│   ├── seed.js                       # Demo D2C ethnic-wear seed data
│   └── migrations/
│       └── 20261217083615_init/
│           └── migration.sql         # Initial SQLite migration
├── src/
│   ├── app.js                        # Express app wiring & middleware
│   ├── server.js                     # HTTP server & graceful shutdown
│   ├── config/
│   │   ├── env.js                    # Environment config
│   │   └── prisma.js                 # PrismaClient singleton
│   ├── middleware/
│   │   ├── auth.js                   # JWT verification & RBAC guard
│   │   ├── errorHandler.js           # Centralized AppError + Prisma error handler
│   │   └── validate.js               # Zod request validation middleware
│   ├── modules/
│   │   ├── auth/                     # Register, login, profile, user listing
│   │   ├── stores/                   # Stores, warehouses & packaging hubs
│   │   ├── shifts/                   # Shift CRUD, overlap & break/duration rules
│   │   ├── attendance/               # Check-in, check-out, list & CSV export
│   │   └── overtime/                 # Overtime policies & monthly summaries
│   └── utils/
│       ├── appError.js               # Operational HTTP errors
│       ├── csv.js                    # RFC-4180 CSV serializer + formula-injection guard
│       └── time.js                   # Overlap detection, break rules & overtime math
└── tests/
    ├── unit/                         # Overlap, validation, overtime & CSV unit tests
    ├── integration/                  # Supertest API integration suite
    └── e2e/                          # Playwright E2E user journey suite
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Default `.env.example` values:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-strong-256-bit-secret-key"
JWT_EXPIRES_IN="12h"
CORS_ORIGIN="*"
```

> **Switching to PostgreSQL:** Update `provider = "postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL` to your PostgreSQL connection string, and regenerate/deploy migrations.

### 3. Generate Prisma Client, Run Migrations & Seed Demo Data

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 4. Start the Server

```bash
npm run dev       # Development mode with auto-reload
npm start         # Production mode
```

Health check: `GET http://localhost:3000/health`

---

## Demo Seed Accounts

All seeded demo users share the password: `Password123!`

| Role | Name | Email | Department | Location |
| :--- | :--- | :--- | :--- | :--- |
| `ADMIN` | Aarav Mehta | `admin@zariloom.in` | `OPERATIONS` | — |
| `MANAGER` | Meera Kapoor | `manager@zariloom.in` | `OPERATIONS` | Mumbai Kala Ghoda Flagship |
| `STAFF` | Rohan Verma | `rohan.wh@zariloom.in` | `WAREHOUSE` | Jaipur Central Ethnic Warehouse |
| `STAFF` | Kavita Saini | `kavita.wh@zariloom.in` | `WAREHOUSE` | Jaipur Central Ethnic Warehouse |
| `STAFF` | Neha Patel | `neha.pkg@zariloom.in` | `PACKAGING` | Surat Bridal Packaging Hub |
| `STAFF` | Vikram Joshi | `vikram.pkg@zariloom.in` | `PACKAGING` | Surat Bridal Packaging Hub |
| `STAFF` | Ananya Nair | `ananya.store@zariloom.in` | `STORE` | Mumbai Kala Ghoda Flagship |
| `STAFF` | Kabir Malhotra | `kabir.store@zariloom.in` | `STORE` | Delhi Khan Market Boutique |

---

## Business Rules Enforced

1. **Shift Duration & Break Rules (`src/utils/time.js`):**
   - `endTime` must be strictly after `startTime` (supports both same-day and overnight shifts).
   - Minimum gross shift length: `60` minutes; maximum gross shift length: `960` minutes (16 hours).
   - `breakMinutes` must be `>= 0` and strictly less than total shift duration.
   - Shifts longer than `6` hours (`360` minutes) require at least `30` minutes of break time.
2. **Shift Overlap Detection (`assertNoShiftOverlap`):**
   - Prevents assigning overlapping `SCHEDULED` shifts to the same staff member across both same-day and overnight windows (`existing.startTime < newEnd && existing.endTime > newStart`).
   - Back-to-back adjacent shifts touching on an exact boundary (e.g., `09:00–17:00` and `17:00–01:00`) are permitted.
3. **Overtime Calculation (`resolveApplicableOvertimeRule` + `calculateOvertimeSplit`):**
   - Matches active overtime rules in priority order: `store + department` > `department` > `store` > `default`.
   - Net worked minutes = `(checkOut - checkIn) - breakMinutes`.
   - `regularMinutes = min(netMinutes, dailyThresholdMinutes)` and `overtimeMinutes = max(0, netMinutes - dailyThresholdMinutes)`.
   - Applies weekday or weekend multipliers when computing payable overtime equivalents in summaries.

---

## REST API Documentation

All protected endpoints require header: `Authorization: Bearer <token>`

### Authentication & Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (`STAFF`) / `ADMIN` | Register a user (role escalation blocked unless `ADMIN`) |
| `POST` | `/api/auth/login` | Public | Authenticate with email + password, returns JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile |
| `GET` | `/api/users` | `ADMIN`, `MANAGER` | List users filtered by `role`, `department`, `storeId` |

### Stores / Locations
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/stores` | Authenticated | List all warehouses, packaging hubs, and retail stores |
| `GET` | `/api/stores/:id` | Authenticated | Get store details |
| `POST` | `/api/stores` | `ADMIN`, `MANAGER` | Create a new store/location |
| `PATCH` | `/api/stores/:id` | `ADMIN`, `MANAGER` | Update store details |

### Shifts
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/shifts` | Authenticated | List shifts (`staffId`, `storeId`, `department`, `status`, `from`, `to`; `STAFF` scoped to self) |
| `GET` | `/api/shifts/:id` | Authenticated | Get shift by ID (`STAFF` scoped to own shifts) |
| `POST` | `/api/shifts` | `ADMIN`, `MANAGER` | Assign a shift with duration/break validation & overlap rejection (`409`) |
| `PATCH` | `/api/shifts/:id` | `ADMIN`, `MANAGER` | Update shift details with re-validation & overlap check |
| `DELETE` | `/api/shifts/:id` | `ADMIN`, `MANAGER` | Delete shift (or mark `CANCELLED` if attendance already linked) |

### Attendance & Monthly Export
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/attendance/check-in` | Authenticated | Check in (auto-links matching shift, rejects duplicate open check-in with `409`) |
| `POST` | `/api/attendance/check-out` | Authenticated | Check out and calculate `regularMinutes` & `overtimeMinutes` |
| `GET` | `/api/attendance` | Authenticated | Filtered list (`staffId`, `storeId`, `status`, `month`, `from`, `to`; `STAFF` scoped to self) |
| `GET` | `/api/attendance/export?month=YYYY-MM&format=csv` | Authenticated | Download monthly attendance report as RFC-4180 CSV (`STAFF` scoped to self) |

### Overtime Rules & Summaries
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/overtime/rules` | Authenticated | List overtime rules |
| `POST` | `/api/overtime/rules` | `ADMIN`, `MANAGER` | Create an overtime policy rule |
| `PATCH` | `/api/overtime/rules/:id` | `ADMIN`, `MANAGER` | Update an overtime policy rule |
| `GET` | `/api/overtime/summary` | Authenticated | Aggregate regular & overtime hours (`month=YYYY-MM` or `from`/`to`) |

---

## Running Tests

| Script | Description |
| :--- | :--- |
| `npm run test:unit` | Run unit tests (overlap checks, shift validation, overtime math, CSV escaping) |
| `npm run test:integration` | Run API integration tests (Supertest against isolated SQLite test DB) |
| `npm test` | Run all Vitest unit + integration tests |
| `npm run test:e2e` | Run Playwright E2E test covering the complete shift, attendance, overtime & CSV export journey |
| `npm run test:all` | Run Vitest suite followed by Playwright E2E tests |

---

## ER Diagram

See [docs/er-diagram.md](./docs/er-diagram.md) for the full Mermaid `erDiagram` documenting all tables, keys, and relationships.
