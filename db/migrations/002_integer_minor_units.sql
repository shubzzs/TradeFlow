DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'instruments' AND column_name = 'last_price'
  ) THEN
    ALTER TABLE instruments
      ALTER COLUMN last_price TYPE BIGINT USING round(last_price * 100)::BIGINT;
    ALTER TABLE instruments RENAME COLUMN last_price TO last_price_minor;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'accounts' AND column_name = 'cash_balance'
  ) THEN
    ALTER TABLE accounts ALTER COLUMN cash_balance DROP DEFAULT;
    ALTER TABLE accounts ALTER COLUMN cash_reserved DROP DEFAULT;
    ALTER TABLE accounts
      ALTER COLUMN cash_balance TYPE BIGINT USING round(cash_balance * 100)::BIGINT,
      ALTER COLUMN cash_reserved TYPE BIGINT USING round(cash_reserved * 100)::BIGINT;
    ALTER TABLE accounts RENAME COLUMN cash_balance TO cash_balance_minor;
    ALTER TABLE accounts RENAME COLUMN cash_reserved TO cash_reserved_minor;
    ALTER TABLE accounts ALTER COLUMN cash_balance_minor SET DEFAULT 10000000;
    ALTER TABLE accounts ALTER COLUMN cash_reserved_minor SET DEFAULT 0;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'orders' AND column_name = 'limit_price'
  ) THEN
    ALTER TABLE orders ALTER COLUMN reserved_cash DROP DEFAULT;
    ALTER TABLE orders
      ALTER COLUMN limit_price TYPE BIGINT USING round(limit_price * 100)::BIGINT,
      ALTER COLUMN reserved_cash TYPE BIGINT USING round(reserved_cash * 100)::BIGINT;
    ALTER TABLE orders RENAME COLUMN limit_price TO limit_price_minor;
    ALTER TABLE orders RENAME COLUMN reserved_cash TO reserved_cash_minor;
    ALTER TABLE orders ALTER COLUMN reserved_cash_minor SET DEFAULT 0;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'executions' AND column_name = 'price'
  ) THEN
    ALTER TABLE executions
      ALTER COLUMN price TYPE BIGINT USING round(price * 100)::BIGINT,
      ALTER COLUMN fee TYPE BIGINT USING round(fee * 100)::BIGINT;
    ALTER TABLE executions RENAME COLUMN price TO price_minor;
    ALTER TABLE executions RENAME COLUMN fee TO fee_minor;
  END IF;
END
$$;

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('ACCEPTED', 'PROCESSING', 'FILLED', 'REJECTED', 'CANCELLED', 'FAILED'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS failure_code TEXT;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_failure_code_consistency;
ALTER TABLE orders ADD CONSTRAINT orders_failure_code_consistency
  CHECK ((status = 'FAILED' AND failure_code IS NOT NULL) OR
         (status <> 'FAILED' AND failure_code IS NULL));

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
