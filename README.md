# TradeFlow

TradeFlow is an educational, backend-first order-management simulator. It processes synthetic orders against fixed seeded prices and gives each registered user an isolated simulated account with $100,000 starting cash.

**This is not a brokerage or financial product.** It does not connect to brokers or exchanges, use live quotes, move real money, or provide investment advice. It is not suitable for real trading.

## Run locally

Requirements: Node.js 22+ and Docker with the Compose plugin.

```sh
cp .env.example .env
# Set JWT_SECRET to a random value of at least 32 characters.
docker compose up --build
```

The API listens on `http://localhost:3000`. PostgreSQL data is stored in the `tradeflow-db` volume. The `migrate` service applies the versioned initial schema and seeds `ACME`, `NORTH`, `PIONEER`, and `RIVER`; the API and worker start after migration succeeds.

Without Compose, start PostgreSQL separately, set `DATABASE_URL` and `JWT_SECRET`, then run:

```sh
npm ci
npm run migrate
npm run dev
# In another terminal:
npm run dev:worker
```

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
