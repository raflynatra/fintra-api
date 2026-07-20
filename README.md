# Fintra API — Personal Daily Transaction Tracker

A RESTful API for tracking daily income and expenses, built with Node.js, Express 5, TypeScript, and PostgreSQL.

## 🚀 Features

- **Authentication** — JWT access tokens (Bearer) + rotating refresh tokens stored as an HttpOnly cookie, bcrypt password hashing, and a change-password flow that revokes all sessions
- **Google OAuth** — Sign in with a Google ID token alongside email/password
- **Transaction Management** — Create, read, update, and delete user-scoped income/expense/transfer transactions
- **Accounts & Transfers** — Cash, bank, e-wallet and credit-card accounts with balances derived from their transactions, plus transfers that move money between them without counting as income or spend
- **Categories & Budgets** — User-defined categories and per-category (or overall) monthly budgets with spend-vs-limit progress
- **Financial Analytics** — All-time and date-range summaries, per-category breakdowns, and monthly trends
- **Filtering & Pagination** — Filter transactions by type, category, account, date range, and amount, with paginated list responses
- **Validation** — Type-safe request validation using Zod schemas
- **OpenAPI & Swagger UI** — Spec generated straight from the Zod schemas; browsable docs and one-click Postman import
- **Structured Logging** — Winston logging with console (dev) and file (prod) transports
- **Rate Limiting** — Throttling on public auth endpoints (login, register, refresh, Google)
- **Standardized Responses** — Consistent success/error envelope across every endpoint

## 📋 Table of Contents

- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Configuration](#️-configuration)
- [Database Setup](#️-database-setup)
- [Running the Application](#-running-the-application)
- [API Documentation](#-api-documentation)
- [Project Structure](#-project-structure)
- [Security](#-security)
- [Response Format](#-response-format)
- [Roadmap](#-roadmap)

## 🔧 Prerequisites

- **Node.js** v20.x or higher
- **PostgreSQL** v14 or higher with the `pgcrypto` extension available
- **npm** package manager

## 📦 Installation

```bash
git clone <repository-url>
cd fintra-api
npm install
cp .env.example .env   # then fill in the values
```

## ⚙️ Configuration

Copy `.env.example` to `.env` and set the following:

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/fintra_db

# Application
NODE_ENV=development
API_PORT=3000

# JWT
JWT_SECRET_KEY=your-super-secret-jwt-key
JWT_REFRESH_SECRET_KEY=your-super-secret-refresh-key
JWT_ACCESS_EXPIRY=900
JWT_REFRESH_EXPIRY=604800

# CORS (comma-separated)
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173

# Logging
LOG_LEVEL=debug
```

| Variable                     | Description                                                       | Default                 |
| ---------------------------- | ----------------------------------------------------------------- | ----------------------- |
| `DATABASE_URL`               | PostgreSQL connection string                                      | Required                |
| `JWT_SECRET_KEY`             | Secret for signing access tokens                                  | Required                |
| `JWT_REFRESH_SECRET_KEY`     | Secret reserved for refresh-token handling                        | Required                |
| `NODE_ENV`                   | `development` or `production`                                     | `development`           |
| `API_PORT`                   | Port for the API server                                           | `3000`                  |
| `JWT_ACCESS_EXPIRY`          | Access token expiry (seconds)                                     | `900` (15 min)          |
| `JWT_REFRESH_EXPIRY`         | Refresh token expiry (seconds)                                    | `604800` (7 days)       |
| `ALLOWED_ORIGINS`            | Comma-separated CORS origins                                      | `http://localhost:3000` |
| `LOG_LEVEL`                  | `error` \| `warn` \| `info` \| `http` \| `debug`                  | `debug`                 |
| `DB_SSL_REJECT_UNAUTHORIZED` | Set to `false` to disable SSL cert verification (production only) | `true`                  |

> Secrets are validated at startup — the app refuses to boot if a required JWT secret or `DATABASE_URL` is missing. Generate a secret with:
> `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`

## 🗄️ Database Setup

Create the database and enable `pgcrypto`:

```sql
CREATE DATABASE fintra_db;
\c fintra_db
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

Run the migrations in order:

```bash
psql -U postgres -d fintra_db -f database/01_create_users_table.sql
psql -U postgres -d fintra_db -f database/02_create_refresh_tokens.sql
psql -U postgres -d fintra_db -f database/03_create_transactions_table.sql
psql -U postgres -d fintra_db -f database/05_simplify_users_soft_delete.sql
psql -U postgres -d fintra_db -f database/06_add_oauth_to_users.sql
psql -U postgres -d fintra_db -f database/07_create_categories_table.sql
psql -U postgres -d fintra_db -f database/08_create_budgets_table.sql
psql -U postgres -d fintra_db -f database/09_create_accounts_table.sql
```

> With Docker Compose, the `database/` folder is mounted at `/docker-entrypoint-initdb.d`, so Postgres runs these automatically in order on first startup. Re-run them with `docker compose down -v && docker compose up` (drops the data volume).

## 🏃 Running the Application

```bash
npm run dev      # development server with hot reload (nodemon)
npm run build    # compile TypeScript (tsc && tsc-alias)
npm start        # run compiled output (node dist/main.js)
npm run openapi  # regenerate openapi.json from the Zod schemas
npm test         # run Jest tests
```

The server starts on `http://localhost:3000` (or your configured port). Health check: `GET /api/health`.

| Script            | Description                                             |
| ----------------- | ------------------------------------------------------- |
| `npm run dev`     | Start development server with hot reload                |
| `npm run build`   | Compile TypeScript to `dist/`                           |
| `npm start`       | Start the compiled production server                    |
| `npm run openapi` | Regenerate `openapi.json` from the routers' Zod schemas |
| `npm test`        | Run the Jest test suite                                 |

## 📚 API Documentation

Base URL: `http://localhost:3000/api`

Protected endpoints require a Bearer access token:

```
Authorization: Bearer <access_token>
```

The refresh token is issued as an HttpOnly `refresh_token` cookie and rotated on `/api/auth/refresh`.

### Interactive docs & Postman

The OpenAPI 3.1 spec is generated from the same Zod schemas that validate incoming requests, so it never drifts from the actual validation rules:

```bash
npm run openapi   # writes openapi.json at the repo root
```

- **Swagger UI** — browse and try endpoints at `http://localhost:3000/api/docs`
- **Raw spec** — `http://localhost:3000/api/docs.json`
- **Postman** — File → Import → select `openapi.json`. Postman builds a collection with a folder per module and request bodies/params pre-filled. Set a bearer token at the collection level to hit protected routes.

Re-run `npm run openapi` after changing any route or validation schema.

### Authentication

- `POST /api/auth/register` — Register a new user (`204`)
- `POST /api/auth/login` — Login; returns an access token and sets the refresh cookie
- `POST /api/auth/google` — Login with a Google ID token; returns an access token and sets the refresh cookie
- `POST /api/auth/refresh` — Rotate the refresh token and issue a new access token
- `POST /api/auth/logout` — Revoke the refresh token and clear the cookie (`204`)
- `PATCH /api/auth/password` — Change password (requires auth; revokes all sessions) (`204`)

### Users

All user endpoints act on the authenticated account — there is no `:id` param, so one user can never read or modify another's profile.

- `GET /api/users/me` — Get the logged-in user's profile
- `PUT /api/users/me` — Update the logged-in user's profile
- `DELETE /api/users/me` — Delete the logged-in user's account

### Transactions

- `POST /api/transactions` — Create a transaction. For `income`/`expense`: `type`, `amount`, `accountId`, optional `categoryId`. For a `transfer`: `type`, `amount`, `accountId` (source), `toAccountId` (destination) — no `categoryId`.
- `GET /api/transactions` — List transactions (filter by `type`, `categoryId`, `accountId`, `dateFrom`/`dateTo`, `amountMin`/`amountMax`; paginated via `page`/`size`). Filtering by `accountId` matches both sides of a transfer, so an account's ledger includes money moved _into_ it.
- `GET /api/transactions/:id` — Get a transaction by ID
- `PUT /api/transactions/:id` — Update a transaction
- `DELETE /api/transactions/:id` — Delete a transaction
- `GET /api/transactions/summary` — All-time income/expense summary
- `GET /api/transactions/summary/date-range` — Summary for a date range (`dateFrom`, `dateTo`)
- `GET /api/transactions/summary/categories` — Per-category breakdown
- `GET /api/transactions/trend/monthly` — Monthly income/expense trend (`months`, default 12)

> Transfers are excluded from every summary and trend endpoint: moving your own money between accounts is neither income nor spend.

### Accounts

- `GET /api/accounts` — List accounts, each with its current balance (`?includeArchived=true` to include archived ones)
- `POST /api/accounts` — Create an account (`name`, `type` — one of `cash`/`bank`/`ewallet`/`credit_card` — optional `initialBalance`, which may be negative)
- `GET /api/accounts/:id` — Get an account by ID, with its balance
- `PUT /api/accounts/:id` — Update `name`, `type`, `initialBalance`, or `isArchived` (pass `isArchived: false` to un-archive)
- `DELETE /api/accounts/:id` — Archive an account (soft delete — its transaction history is kept, and it stops accepting new transactions)

Balances are **derived, never stored**: an account's balance is its `initialBalance` plus every movement in or out, so it can't drift out of sync with the transactions themselves.

### Categories

- `GET /api/categories` — List the user's categories (filter by `type`)
- `POST /api/categories` — Create a category (`name`, `type`)
- `DELETE /api/categories/:id` — Delete a category

### Budgets

- `GET /api/budgets` — List budgets (filter by `periodStart`)
- `POST /api/budgets` — Create a budget (`amount`, `periodStart`, optional `categoryId` — omit for an overall budget)
- `GET /api/budgets/progress` — Spend-vs-limit progress for all budgets
- `GET /api/budgets/:id` — Get a budget by ID
- `GET /api/budgets/:id/progress` — Spend-vs-limit progress for one budget
- `PUT /api/budgets/:id` — Update a budget's amount
- `DELETE /api/budgets/:id` — Delete a budget

See [docs/API_RESPONSE_STANDARDS.md](docs/API_RESPONSE_STANDARDS.md) for the full response-format reference.

### Quick Start Example

```bash
# 1. Register (returns 204 No Content)
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","name":"John Doe","password":"SecurePass123"}'

# 2. Login (capture the access token from the response; refresh token is set as a cookie)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"SecurePass123"}'

# 3. Create a category (capture its id from the response)
curl -X POST http://localhost:3000/api/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{"name":"Salary","type":"income"}'

# 4. Create a transaction (categoryId is optional; it must be a category UUID)
curl -X POST http://localhost:3000/api/transactions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{"type":"income","amount":5000.00,"categoryId":"<category_id>","description":"Monthly salary"}'

# 5. Get the summary
curl http://localhost:3000/api/transactions/summary \
  -H "Authorization: Bearer <access_token>"
```

## 📁 Project Structure

```
fintra-api/
├── src/
│   ├── configs/                 # db pool, env validation, logger, barrel
│   │   ├── db.ts
│   │   ├── env.ts
│   │   ├── logger.ts
│   │   └── index.ts
│   ├── constants/               # HttpStatus, ErrorCode, app constants
│   │   ├── error-codes.ts
│   │   ├── http-status.ts
│   │   └── index.ts
│   ├── error/                   # BaseError + custom error classes
│   │   ├── custom-errors.ts
│   │   └── index.ts
│   ├── middlewares/             # auth, docs, error, request-logger, validate
│   │   ├── auth-middleware.ts
│   │   ├── docs-middleware.ts   # mounts Swagger UI + /api/docs.json
│   │   ├── error-middleware.ts
│   │   ├── request-logger-middleware.ts
│   │   └── validate-middleware.ts
│   ├── modules/                 # feature modules
│   │   ├── auth/                # register/login/google/refresh/logout/change-password
│   │   ├── user/
│   │   ├── category/
│   │   ├── budget/
│   │   └── transaction/         # controller, service, repository, routes,
│   │                            # validation, types, utils, index
│   ├── types/
│   │   └── express.d.ts         # augments Request.user
│   ├── utils/                   # api-response, express-helpers, password,
│   │                            # validation, index
│   ├── app.ts                   # Express app setup (global middleware)
│   ├── main.ts                  # entry point (bootstrap + graceful shutdown)
│   └── register-routes.ts       # API_ROUTES mount table + health check
├── scripts/
│   ├── _bootstrap-env.ts        # env defaults for the generator
│   └── generate-openapi.ts      # builds openapi.json from the Zod schemas
├── openapi.json                 # generated — run `npm run openapi`
├── database/                    # SQL migrations (run manually, in order)
│   ├── 01_create_users_table.sql
│   ├── 02_create_refresh_tokens.sql
│   ├── 03_create_transactions_table.sql
│   ├── 05_simplify_users_soft_delete.sql
│   ├── 06_add_oauth_to_users.sql
│   ├── 07_create_categories_table.sql
│   ├── 08_create_budgets_table.sql
│   └── 09_create_accounts_table.sql
├── docs/
│   └── API_RESPONSE_STANDARDS.md
├── docker/                      # Docker assets
├── docker-compose.yaml
├── docker-compose.prod.yaml
├── package.json
├── tsconfig.json
└── README.md
```

Path alias `@/` maps to `src/` (configured in `tsconfig.json` and `tsc-alias`).

## 🔒 Security

- **JWT authentication** — short-lived access tokens; long-lived refresh tokens rotated on use and stored hashed in the database
- **HttpOnly refresh cookie** — `httpOnly`, `secure` (production), `sameSite: strict`
- **Password hashing** — bcrypt with salt rounds
- **Rate limiting** — on public auth endpoints
- **SQL injection prevention** — parameterized queries only
- **CORS** — configurable origin allowlist
- **Helmet** — secure HTTP headers
- **Startup validation** — required secrets/DB URL verified before boot; SSL verification on by default in production

## 📊 Response Format

### Success

```json
{
  "success": true,
  "data": {},
  "message": "Operation successful"
}
```

### Paginated

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 45,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "message": "Operation successful"
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description",
    "details": []
  }
}
```

## 🗺️ Roadmap

Shipped:

- ✅ **Google OAuth login** alongside email/password
- ✅ **Categories** — user-defined income/expense categories
- ✅ **Budgets** — per-category and overall monthly limits with spend-vs-limit progress
- ✅ **Accounts & transfers** — cash/bank/e-wallet/credit-card accounts with derived balances, and transfers between them

Planned:

- **Insights** — overspend alerts, category breakdowns, and period-over-period comparisons (must exclude `type = 'transfer'` from every aggregate)
- **Dashboard** — a single composed overview endpoint (balance, budgets, alerts, recent activity, trend)
- **Receipt upload** — capture transactions from an uploaded receipt image/PDF via OCR (review-before-save)
- **Email import** — ingest bank/transaction emails via IMAP polling into a review queue

## 🧪 Testing

Jest is configured (`npm test`), but no test files exist yet — the command currently exits non-zero with "No tests found". Tests are to be added alongside new features.

## 🤝 Contributing

1. Create a feature branch (`git checkout -b feat/your-feature`)
2. Follow the existing module conventions and TypeScript strict mode
3. Write meaningful commit messages
4. Open a Pull Request

## 📝 License

ISC License.

## 👨‍💻 Author

**Rafly Natra**
