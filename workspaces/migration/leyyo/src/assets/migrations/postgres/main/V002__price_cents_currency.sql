-- Release 2: the price is kept under its new name, the currency gets a value for the rows that
-- exist before it is required, and the colour goes.
ALTER TABLE bikes RENAME COLUMN price TO price_cents;
ALTER TABLE bikes ADD COLUMN currency text NOT NULL DEFAULT 'EUR';
ALTER TABLE bikes ALTER COLUMN currency DROP DEFAULT;
ALTER TABLE bikes DROP COLUMN color;
