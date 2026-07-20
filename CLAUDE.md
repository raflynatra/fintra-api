# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Development server with hot reload (nodemon)
npm run build      # Compile TypeScript: tsc && tsc-alias
npm start          # Run compiled output: node dist/main.js
npm test           # Run Jest tests
npm run openapi     # Generate openapi.json from the routers' Zod schemas
```

**API docs / Postman:** `npm run openapi` writes `openapi.json` (OpenAPI 3.1) by introspecting `API_ROUTES` in `src/register-routes.ts` — it reads each route's `authenticate` middleware and the schema attached to `validate()` (`scripts/generate-openapi.ts`). Import that file into Postman (File → Import), or browse Swagger UI at `/api/docs` (raw spec at `/api/docs.json`), mounted by `src/middlewares/docs-middleware.ts` before helmet. Re-run after changing any route or validation schema. Success-status codes default to a heuristic (POST→201, DELETE→204, else 200); endpoints that differ (mostly `/api/auth`, e.g. register→204, login→200) are corrected via `SUCCESS_STATUS_OVERRIDES` in the generator — keep it in sync if a controller's `send*` helper changes.

No single-test command is configured; run `npx jest <path>` to target a specific test file.

## Commit Conventions

- **One line only** — the commit message is a single subject line with no body paragraphs.
- **No co-author trailer** — never add `Co-Authored-By` (or any co-author attribution).
- Use conventional-commit prefixes where they fit (`feat`, `fix`, `refactor`, `chore`, …), scoped when useful (e.g. `feat(auth): …`).
- Keep the subject clear and easy to understand in plain language.

## Environment Setup

Copy `.env.example` to `.env`. Required variables:

```
DATABASE_URL=postgresql://username:password@localhost:5432/fintra_db
NODE_ENV=development
API_PORT=3000
JWT_SECRET_KEY=...
JWT_REFRESH_SECRET_KEY=...
JWT_ACCESS_EXPIRY=900
JWT_REFRESH_EXPIRY=604800
ALLOWED_ORIGINS=http://localhost:3000
LOG_LEVEL=debug
```

Database must have the `pgcrypto` extension enabled.

With Docker, the `database/` folder is mounted at `/docker-entrypoint-initdb.d`, so Postgres runs every `database/*.sql` file in numeric order automatically on first startup (empty volume). Edits to existing files only take effect after `docker compose down -v` (which drops the data volume).

To run migrations manually instead, apply them in order:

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

## Architecture

**Stack:** Express 5, TypeScript (strict), PostgreSQL via `pg`, Zod validation, Winston logging, JWT auth with HttpOnly cookie refresh tokens.

**Path alias:** `@/` maps to `src/` (configured in tsconfig `paths` + `tsc-alias` for compiled output).

**Module structure** — each feature lives in `src/modules/<name>/` with these layers:

- `*.routes.ts` — Express Router, applies middleware (auth, rate limiters, validate)
- `*.controller.ts` — HTTP handlers using `asyncHandler`, calls service, returns via `sendSuccess`/`sendCreated`/`sendNoContent`/`sendPaginated`
- `*.service.ts` — Business logic, throws typed errors from `@/error`
- `*.repository.ts` — Raw SQL via `pg` pool (`@/configs/db`), parameterized queries only
- `*.validation.ts` — Zod schemas consumed by the `validate()` middleware
- `*.types.ts` — TypeScript interfaces for request/response shapes
- `*.utils.ts` — Module-local helpers (e.g., `mapToResponse` for DB row → response shape)

**Request lifecycle:**

1. `src/app.ts` (`createApp`) applies global middleware: helmet, CORS, JSON body parser, cookie-parser, request logger
2. `src/register-routes.ts` mounts `/api/health`, `/api/auth`, `/api/users`, `/api/transactions`, `/api/accounts`, `/api/categories`, `/api/budgets`, then `notFoundMiddleware` and `errorMiddleware` (always last)
3. Route → `validate(schema)` middleware (Zod, validates `body`/`params`/`query`/`cookies`) → `authenticate` middleware (JWT Bearer) → controller → service → repository

**Error handling:** All custom errors extend `BaseError` (`src/error/custom-errors.ts`) with `statusCode`, `code` (from `ErrorCode` constants), `isOperational`, and optional `details[]`. The global `errorMiddleware` (`src/middlewares/error-middleware.ts`) catches them and formats the standard error response. Operational errors (user-facing) vs. non-operational errors (bugs/DB failures) are distinguished via `isOperational`.

**API response format:** All responses use helpers from `src/utils/api-response.ts`:

- `sendSuccess(res, data, message?)` — 200
- `sendCreated(res, data, message?)` — 201
- `sendNoContent(res)` — 204
- `sendPaginated(res, data[], pagination, message?)` — 200 with pagination metadata
- `sendError(res, code, message, statusCode, details?)` — used by error middleware

**Validation schema convention:** Every `*.validation.ts` schema is a `z.object({ ... })` whose top-level keys are a subset of `{ body, params, query, cookies }` (matching what `validate()` parses). Access a request part via `schema.shape.body` etc. Query schemas that coerce (e.g. pagination) use `.default().transform().pipe()`, so their _input_ side is strings. `validate(schema)` and `authenticate` are the two identifiable route middlewares (used e.g. by the OpenAPI generator to detect auth + pull schemas).

**Response envelope shapes** (`src/utils/api-response.ts`):

- Success: `{ success: true, data, message? }`
- Paginated: `{ success: true, data: [], pagination: { page, limit, total, totalPages, hasNextPage, hasPreviousPage }, message? }`
- Error: `{ success: false, error: { code, message, details? } }`

**Endpoint inventory** (all authenticated except auth's public endpoints):

- `GET /api/health` — public health check
- Auth (`/api/auth`): `POST /register`, `POST /login`, `POST /google`, `POST /refresh` (public, rate-limited); `POST /logout`, `PATCH /password` (authenticated)
- Users (`/api/users`): `GET /me`, `PUT /me`, `DELETE /me` — always scoped to `req.user.id`, no `:id` param
- Transactions (`/api/transactions`): `GET /summary`, `GET /summary/date-range`, `GET /summary/categories`, `GET /trend/monthly`, then CRUD `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` — analytics routes registered before `/:id` to avoid param conflicts
- Accounts (`/api/accounts`): `GET /` (`?includeArchived=`), `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` (archives — soft delete)
- Categories (`/api/categories`): `GET /`, `POST /`, `DELETE /:id`
- Budgets (`/api/budgets`): `GET /progress`, `GET /`, `POST /`, `GET /:id/progress`, `GET /:id`, `PUT /:id`, `DELETE /:id`

**Accounts, transfers and balances** (two rules any new aggregate must follow):

- **A `transfer` is neither income nor spend.** `transactions.type` is `income | expense | transfer`; a transfer is a _single_ row with `account_id` (source) + `to_account_id` (destination) and always a NULL `category_id`, enforced by `chk_transactions_transfer_shape`. **Every aggregate over `transactions` must exclude `type = 'transfer'`** or it will double-count. The existing summary/trend queries do this implicitly via `FILTER (WHERE type = 'income'|'expense')`, and `budget.repository.ts`'s spend query via `type = 'expense'`; `getCategorySummary` needs the explicit `AND t.type <> 'transfer'` it now carries.
- **Account balances are derived, never stored.** There is no `accounts.balance` column: balance = `initial_balance` + movements, computed on read (the `movements` CTE in `AccountRepository.findAllForUser`, or `BALANCE_EXPRESSION` for single rows). Don't add a cached balance column — it would need multi-statement DB transactions the repo layer doesn't use anywhere. Note `/api/transactions/summary`'s `balance` (income − expense) is a _different number_ from the sum of account balances (which also includes opening balances).

**Auth flow:** Access token (JWT, short-lived) in `Authorization: Bearer` header; refresh token stored in HttpOnly cookie (`refresh_token`). `POST /api/auth/refresh` rotates both tokens. `POST /api/auth/logout` revokes the refresh token in DB and clears the cookie.

**`req.user`** is typed via `src/types/express.d.ts` and populated by `authenticate` middleware with `{ id, email }`.

**Configs** (`src/configs/`): `db.ts` exports the `pg` connection pool; `logger.ts` exports Winston logger with helper functions (`logInfo`, `logError`, `logWarn`, `logHttp`, `logDebug`).

**Constants** (`src/constants/`): `HttpStatus`, `ErrorCode`, JWT/cookie settings, CORS options, rate limit config — import from `@/constants`.

## Code Standards

### General

- Use descriptive, intention-revealing names for all variables, functions, parameters, and types. Avoid abbreviations (`usrId` → `userId`, `amt` → `amount`, `req` is fine as it's Express convention).
- Extract magic numbers and strings to named constants. Never repeat a literal value more than once.
- Keep functions small and single-purpose. If a function needs a comment to explain what it does, it should be split or renamed.
- Prefer `??` (nullish coalescing) over `||` for null/undefined checks to avoid coercing falsy values.

### SonarQube Rules

- No dead code: remove unused variables, functions, imports, and unreachable branches.
- No duplicate code: extract repeated logic into shared utilities. The `src/utils/` directory is the right place.
- Cognitive complexity must stay low — avoid deeply nested conditionals; early-return instead.
- Every `Promise` must be awaited or explicitly handled with `.catch()`. Never fire-and-forget without handling errors.
- Do not swallow errors in `catch` blocks. Either rethrow, transform into a typed error, or log-and-rethrow.
- Boolean expressions must not contain side effects.

### OWASP Security

- **Injection (A03):** Use parameterized queries only — never concatenate user input into SQL strings.
- **Broken Auth (A07):** JWT secrets must come from environment variables. Never use hardcoded fallback secrets in production; call `validateEnvironment()` at startup.
- **Sensitive Data (A02):** Never log passwords, tokens, or PII. Sanitize log output before writing.
- **Security Misconfiguration (A05):** SSL `rejectUnauthorized` must default to `true` in production. Disable only via explicit `DB_SSL_REJECT_UNAUTHORIZED=false`.
- **XSS (A03):** Text fields stored in the DB (`description`, `category`) must be validated with Zod length/character constraints. Do not reflect raw user input back in error messages.
- **Insecure Design (A04):** All data-access queries must be scoped to the authenticated `user_id`. Never fetch rows without a user scope filter.
- **Rate Limiting (A04):** All public endpoints (login, register, refresh) must have rate limiters. Add new public endpoints to `auth-middleware.ts` rate limiter exports.
- **Cookie Security:** Refresh token cookies must use `httpOnly: true`, `secure: true` (production), `sameSite: "strict"`. Always use `REFRESH_COOKIE_OPTIONS` from `@/constants` — never construct cookie options inline.
