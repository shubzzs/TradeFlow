if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
process.env.JWT_SECRET ??= "test-secret-that-is-long-enough-for-unit-tests";
process.env.SIMULATED_FEE_BPS ??= "10";
