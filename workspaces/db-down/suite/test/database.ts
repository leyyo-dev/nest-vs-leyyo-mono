import pg from 'pg';
import { DatabaseProxy } from './database-proxy.ts';

/** Where `ly-postgres` is (`SQL_POSTGRES_*`); the suite is skipped without it. */
export const HOST = process.env['SQL_POSTGRES_HOST'];
const PORT = Number(process.env['SQL_POSTGRES_PORT'] ?? 35432);

/** A proxy of its own for a scenario, on a reserved port and closed: the database is down. */
export const newProxy = async (): Promise<DatabaseProxy> => {
  const proxy = new DatabaseProxy(HOST ?? '127.0.0.1', PORT);
  await proxy.reserve();
  return proxy;
};

const statement = async (sql: string): Promise<void> => {
  const client = new pg.Client({
    host: HOST,
    port: PORT,
    database: process.env['SQL_POSTGRES_DATABASE'],
    user: process.env['SQL_POSTGRES_USER'],
    password: process.env['SQL_POSTGRES_PASSWORD'],
  });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
};

/**
 * Creates the schema of a test file with its table of two bikes, straight on PostgreSQL. The test
 * files run at the same time, so each has a schema of its own.
 */
export const createSchema = (schema: string): Promise<void> =>
  statement(
    `DROP SCHEMA IF EXISTS ${schema} CASCADE;
     CREATE SCHEMA ${schema};
     CREATE TABLE ${schema}.bikes (id integer PRIMARY KEY, name text NOT NULL);
     INSERT INTO ${schema}.bikes VALUES (1, 'Velo One'), (2, 'Velo Two')`,
  );

/** Drops the schema of a test file. */
export const dropSchema = (schema: string): Promise<void> =>
  statement(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);

/**
 * The environment that points an application at the proxy instead of PostgreSQL and at the schema
 * of the test file.
 */
export const through = (
  schema: string,
  proxy: DatabaseProxy,
  env: Readonly<Record<string, string>> = {},
): Record<string, string> => ({
  SQL_POSTGRES_HOST: '127.0.0.1',
  SQL_POSTGRES_PORT: String(proxy.port),
  SAMPLE_SCHEMA: schema,
  // Leyyo waits 5 s between failing readiness and stopping; the scenarios that do not measure the
  // shutdown skip that wait.
  INFRA_DRAIN_DELAY_MS: '0',
  ...env,
});
