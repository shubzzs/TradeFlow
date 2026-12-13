# TradeFlow

TradeFlow is an educational, backend-first order-management simulator. It processes synthetic orders against fixed seeded prices and gives each registered user an isolated simulated account with $100,000 starting cash.

**This is not a brokerage or financial product.** It does not connect to brokers or exchanges, use live quotes, move real money, or provide investment advice. It is not suitable for real trading.

## Run locally

Requirements: Node.js 22+ and Docker with the Compose plugin.

```sh
cp .env.example .env
# Replace JWT_SECRET with a random value of at least 32 characters.
# For example: node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
docker compose up --build
```

The API listens on `http://localhost:3000`. PostgreSQL data is stored in the `tradeflow-db` volume. The `migrate` service applies the versioned initial schema and seeds `ACME`, `NORTH`, `PIONEER`, and `RIVER`; the API and worker start after migration succeeds.

Open `http://localhost:3000` for the browser dashboard and first-visit showcase. Visitors can see the simulated order lifecycle and fixed seeded prices before signing in. Create or access a simulated account to view balances, positions, and order history, and to submit or cancel eligible simulated orders. The dashboard is served by the API process on the same port; the separate worker must remain running for accepted orders to progress.

Compose reads `JWT_SECRET` from `.env` and requires it to be set. The same secret is passed to the migration, API, and worker services; do not commit `.env` or use a production secret for local development.

Without Compose, start PostgreSQL separately, set `DATABASE_URL` and `JWT_SECRET`, then run:

```sh
npm ci
npm run migrate
npm run dev
# In another terminal:
npm run dev:worker
```

With the API and worker running, open `http://localhost:3000` in a browser. The UI uses the same API origin and requires no separate frontend server or port.

## API

OpenAPI: `GET /openapi.json`
Liveness: `GET /health/live`
Readiness (includes a database check): `GET /health/ready`

All request objects reject unknown fields. Financial values are decimal strings, not JSON numbers. Authentication uses short-lived HS256 bearer tokens and bcrypt password hashes; passwords are limited to bcrypt's 72-byte input maximum. Registration creates the user's isolated synthetic account.

```sh
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"learner@example.test","password":"example-password-123"}'
```

Use the returned token to place an order. The `Idempotency-Key` must be 8–128 printable ASCII characters. Reusing the same key and payload returns the original order; using it with a different payload returns `409`.

```sh
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer <token>" \
  -H "Idempotency-Key: training-order-0001" \
  -H "Content-Type: application/json" \
  -d '{"symbol":"ACME","side":"BUY","type":"MARKET","quantity":"2"}'
```

Endpoints:

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register` | Register and create a simulated account |
| POST | `/api/v1/auth/login` | Authenticate and issue a short-lived token |
| GET | `/api/v1/instruments` | List seeded instruments and simulated prices |
| GET | `/api/v1/account` | Read the authenticated user's cash and holdings |
| POST | `/api/v1/orders` | Submit a market or limit buy/sell order |
| GET | `/api/v1/orders?limit=50&cursor=<nextCursor>` | List the authenticated user's orders with stable cursor pagination |
| GET | `/api/v1/orders/{orderId}` | Read order, execution, and event timeline |
| POST | `/api/v1/orders/{orderId}/cancel` | Cancel only while still queued and unclaimed |

Quantity supports up to 6 fractional digits; limit price supports up to 2. Simulated fees are configured using `SIMULATED_FEE_BPS` (default: 10 basis points). Buy orders reserve estimated cash including the fee; sell orders reserve holdings. Funds and holdings are checked before acceptance. Limit orders are evaluated once by the worker against the seeded simulated price and rejected with `NOT_EXECUTABLE` if the limit cannot execute.

Lifecycle: `ACCEPTED` → `PROCESSING` → `FILLED` or `REJECTED`; `ACCEPTED` → `CANCELLED` is allowed only before the worker claims the durable job. Order events are append-only. PostgreSQL transactions, row locks, an outbox table, expiring worker leases, and a unique execution per order protect reservations and worker retries.

## Development

```sh
npm test
npm run build
```

The default test suite covers strict order validation, decimal fee rounding, limit-price decisions, safe public errors, and HTTP contracts. PostgreSQL-backed lifecycle/concurrency tests run with `TEST_DATABASE_URL` set to a dedicated disposable database:

```sh
$env:TEST_DATABASE_URL = "postgres://tradeflow:tradeflow@localhost:5432/tradeflow_test"
npm run test:integration
```

The integration suite creates test users/orders and does not clean them up; use a disposable test database, not development or production data.

## Developer handoff

### Local development

1. Install Node.js 22 or newer and PostgreSQL. From the repository root, run `npm ci`.
2. Set `DATABASE_URL` to a database dedicated to TradeFlow and set `JWT_SECRET` to a random value of at least 32 characters. `.env.example` shows the supported settings.
3. Run `npm run migrate` once to apply the schema and seed the synthetic instruments.
4. Start the API with `npm run dev`, then start the durable order worker in a second terminal with `npm run dev:worker`.
5. Confirm `GET /health/live` returns `200` and `GET /health/ready` returns `200` before using the API. Read `GET /openapi.json` for the HTTP contract.

For a code change, the standard checks are `npm run build` and `npm test`. To verify PostgreSQL transaction, worker, and concurrency behavior, point `TEST_DATABASE_URL` at a separate disposable database and run `npm run test:integration`. The integration tests apply the database schema and leave their test records in place.

### Runtime boundaries

TradeFlow is a learning simulator, not production trading software. It uses fixed seeded prices and simulated balances only. Do not connect broker/exchange credentials, real market feeds, payment systems, or real-money accounts. PostgreSQL is the source of truth for orders, reservations, events, and worker jobs; the worker must run for accepted orders to progress. A `FILLED` order represents only a deterministic simulated execution.

### Operational verification

After startup, register a user, authenticate with the returned bearer token, submit a market buy with a unique `Idempotency-Key`, then poll `GET /api/v1/orders/{orderId}` until it reaches `FILLED`. Check `GET /api/v1/account` to confirm the synthetic cash and position update. Repeat the same submission with the same key and payload to confirm the original order is returned; a different payload with that key should return `409`. Use a fresh registration address and idempotency key for each run.
