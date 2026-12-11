// The caller of the scenarios: a POST with an `Idempotency-Key`, the answer with the headers a
// replay carries, and the books of the shop.
import { createHmac, randomBytes } from 'node:crypto';
import type { Framework, ShopApp, ShopExit } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';

type Json = Record<string, unknown>;

/** What an application answered, with the headers idempotency writes. */
export interface Answer {
  readonly status: number;
  readonly body: Json;
  /** `Idempotent-Replayed`. */
  readonly replayed: string | null;
  /** `Idempotency-Key`, when the answer echoes it. */
  readonly key: string | null;
  /** `Cache-Status` (RFC 9211). */
  readonly cacheStatus: string | null;
  /** `Retry-After`. */
  readonly retryAfter: string | null;
}

/** A request of a scenario; `body` is sent as it is when it is a string. */
export interface Call {
  readonly path?: string;
  readonly key?: string;
  readonly body?: unknown;
  readonly token?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

/** The charge of every scenario: order `ord-1001` for 49.90. */
export const CHARGE = { orderId: 'ord-1001', amountCents: 4990 } as const;

/** Posts a charge (`POST /charges` unless a path is given) and reads the answer. */
export const post = async (app: ShopApp, call: Call = {}): Promise<Answer> => {
  const body = call.body ?? CHARGE;
  const response = await fetch(`${app.url}${call.path ?? '/charges'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(call.key === undefined ? {} : { 'Idempotency-Key': call.key }),
      ...(call.token === undefined ? {} : { Authorization: `Bearer ${call.token}` }),
      ...call.headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return {
    status: response.status,
    body: (await response.json()) as Json,
    replayed: response.headers.get('idempotent-replayed'),
    key: response.headers.get('idempotency-key'),
    cacheStatus: response.headers.get('cache-status'),
    retryAfter: response.headers.get('retry-after'),
  };
};

/** What the shop booked so far: the charges that reached the provider, and the refunds. */
export const ledger = async (app: ShopApp): Promise<Json> =>
  (await app.send({ method: 'GET', path: '/ledger' })).body as Json;

/** Sets how the provider answers the next charge: `declined`, `down` or `late`. */
export const nextCharge = async (app: ShopApp, mode: string): Promise<void> => {
  await app.send({ method: 'POST', path: '/ledger/provider', body: { mode } });
};

/** The fields of an error body that stay the same from call to call. */
export const errorOf = (body: Json): Json => {
  const rest = { ...body };
  delete rest['time'];
  delete rest['correlation'];
  delete rest['services'];
  return rest;
};

/** An application to start: the framework, its entry point and what is added to its environment. */
export type Start = readonly [Framework, string?, Readonly<Record<string, string>>?];

/** Starts the applications, runs the scenario and stops them again, also when it fails. */
export const withShops = async (
  starts: readonly Start[],
  scenario: (...shops: ShopApp[]) => Promise<void>,
): Promise<void> => {
  const shops = await Promise.all(starts.map(([f, entry, env]) => apps.start(f, entry, env)));
  try {
    await scenario(...shops);
  } finally {
    await Promise.all(shops.map((s) => s.stop()));
  }
};

/**
 * Runs `main` of an application that is expected to stop on its own, with `env` added to the
 * environment for that run only (the processes of `apps.exit` take the environment of the suite).
 */
export const exitWith = async (
  framework: Framework,
  env: Readonly<Record<string, string>>,
): Promise<ShopExit> => {
  const before = Object.keys(env).map((name) => [name, process.env[name]] as const);
  Object.assign(process.env, env);
  try {
    return await apps.exit(framework, 'main');
  } finally {
    for (const [name, value] of before) {
      if (value === undefined) {
        Reflect.deleteProperty(process.env, name);
      } else {
        process.env[name] = value;
      }
    }
  }
};

/** The log lines of an application that are a warning or an error. */
export const alarmsOf = (output: string): string[] =>
  output.split('\n').filter((l) => /"level":"(warn|error)"/.test(l));

/** The three rows that answer `POST /charges` without a token. */
export const ROWS: readonly Start[] = [['leyyo'], ['nest'], ['nest', 'hand.main']];

/** Waits; for a `Retry-After` and for the end of a key's lifetime. */
export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** The key of this run's tokens: made when the suite starts, never written anywhere. */
const SECRET = randomBytes(48).toString('base64url');

/** What both sides read the key from: `SECURITY_JWT_SECRET` on Leyyo, `JWT_SECRET` on NestJS. */
export const KEY_ENV = { SECURITY_JWT_SECRET: SECRET, JWT_SECRET: SECRET };

const encode = (value: Json): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An HS256 access token of a customer of the shop, valid for five minutes. */
export const tokenOf = (sub: string): string => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://id.velo.example',
    aud: 'velo-shop',
    iat: now,
    exp: now + 300,
    sub,
  };
  const text = `${encode({ alg: 'HS256', typ: 'at+jwt' })}.${encode(claims)}`;
  return `${text}.${createHmac('sha256', SECRET).update(text).digest('base64url')}`;
};
