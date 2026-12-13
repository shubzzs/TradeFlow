CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS instruments (
  symbol TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  last_price_minor BIGINT NOT NULL CHECK (last_price_minor > 0),
  enabled BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id),
  cash_balance_minor BIGINT NOT NULL DEFAULT 10000000 CHECK (cash_balance_minor >= 0),
  cash_reserved_minor BIGINT NOT NULL DEFAULT 0 CHECK (cash_reserved_minor >= 0 AND cash_reserved_minor <= cash_balance_minor),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS positions (
  account_id UUID NOT NULL REFERENCES accounts(id),
  symbol TEXT NOT NULL REFERENCES instruments(symbol),
  quantity NUMERIC(20, 6) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reserved_quantity NUMERIC(20, 6) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity),
  PRIMARY KEY (account_id, symbol)
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  account_id UUID NOT NULL REFERENCES accounts(id),
  symbol TEXT NOT NULL REFERENCES instruments(symbol),
  side TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
  order_type TEXT NOT NULL CHECK (order_type IN ('MARKET', 'LIMIT')),
  quantity NUMERIC(20, 6) NOT NULL CHECK (quantity > 0),
  limit_price_minor BIGINT,
  status TEXT NOT NULL CHECK (status IN ('ACCEPTED', 'PROCESSING', 'FILLED', 'REJECTED', 'CANCELLED', 'FAILED')),
  rejection_code TEXT,
  failure_code TEXT,
  reserved_cash_minor BIGINT NOT NULL DEFAULT 0 CHECK (reserved_cash_minor >= 0),
  reserved_quantity NUMERIC(20, 6) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((order_type = 'LIMIT' AND limit_price_minor IS NOT NULL AND limit_price_minor > 0) OR
         (order_type = 'MARKET' AND limit_price_minor IS NULL)),
  CONSTRAINT orders_failure_code_consistency
    CHECK ((status = 'FAILED' AND failure_code IS NOT NULL) OR
           (status <> 'FAILED' AND failure_code IS NULL))
);
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders(status, created_at);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  user_id UUID NOT NULL REFERENCES users(id),
  idempotency_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  order_id UUID NOT NULL REFERENCES orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id),
  event_type TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events(order_id, id);

CREATE OR REPLACE FUNCTION prevent_order_event_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'order_events is append-only';
END;
$$;
DROP TRIGGER IF EXISTS order_events_immutable ON order_events;
CREATE TRIGGER order_events_immutable
  BEFORE UPDATE OR DELETE ON order_events
  FOR EACH ROW EXECUTE FUNCTION prevent_order_event_mutation();

CREATE OR REPLACE FUNCTION enforce_order_status_transition() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;
  IF (OLD.status = 'ACCEPTED' AND NEW.status IN ('PROCESSING', 'CANCELLED')) OR
     (OLD.status = 'PROCESSING' AND NEW.status IN ('FILLED', 'REJECTED', 'FAILED')) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'invalid order status transition: % -> %', OLD.status, NEW.status
    USING ERRCODE = '23514';
END;
$$;
DROP TRIGGER IF EXISTS orders_status_transition ON orders;
CREATE TRIGGER orders_status_transition
  BEFORE UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION enforce_order_status_transition();

CREATE TABLE IF NOT EXISTS executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id),
  symbol TEXT NOT NULL REFERENCES instruments(symbol),
  side TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
  quantity NUMERIC(20, 6) NOT NULL CHECK (quantity > 0),
  price_minor BIGINT NOT NULL CHECK (price_minor > 0),
  fee_minor BIGINT NOT NULL CHECK (fee_minor >= 0),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outbox_jobs (
  id BIGSERIAL PRIMARY KEY,
  order_id UUID NOT NULL UNIQUE REFERENCES orders(id),
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'PROCESSING', 'DONE')),
  attempts INTEGER NOT NULL DEFAULT 0,
  lease_until TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS outbox_ready_idx ON outbox_jobs(status, lease_until, created_at);
