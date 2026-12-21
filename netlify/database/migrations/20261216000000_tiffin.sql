CREATE TABLE IF NOT EXISTS business(id text PRIMARY KEY, module text NOT NULL, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(key text PRIMARY KEY, person text, expires bigint);
CREATE TABLE IF NOT EXISTS attempts(key text PRIMARY KEY, count int, expires bigint);
CREATE TABLE IF NOT EXISTS audit(id text PRIMARY KEY, at timestamptz DEFAULT now(), data jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS audit_chronological ON audit(at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS phone_unique ON business ((data->>'phone')) WHERE module IN ('Customers','Staff');
CREATE UNIQUE INDEX IF NOT EXISTS subscription_meal ON business ((data->>'subscription'),(data->>'date'),(data->>'meal')) WHERE module='Orders' AND data->>'subscription'<>'';
CREATE UNIQUE INDEX IF NOT EXISTS one_receipt ON business ((data->>'bill')) WHERE module='Finance' AND data->>'category'='Receipt';
