import { createHmac, randomBytes } from 'node:crypto';
import type { ShopApp } from '@leyyo/nest-vs-leyyo-shared/testing';

type Json = Record<string, unknown>;

/** The key of this run's tokens: made when the suite starts, never written anywhere. */
const SECRET = randomBytes(48).toString('base64url');

/** What both applications read the key from: `SECURITY_JWT_SECRET` on Leyyo, `JWT_SECRET` on NestJS. */
export const KEY_ENV = { SECURITY_JWT_SECRET: SECRET, JWT_SECRET: SECRET };

const encode = (value: Json): string => Buffer.from(JSON.stringify(value)).toString('base64url');

const signatureOf = (text: string, key: string): string =>
  createHmac('sha256', key).update(text).digest('base64url');

/** The claims every token of the shop carries, valid for five minutes. */
const claimsOf = (claims: Json): Json => {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: 'https://id.velo.example',
    aud: 'velo-shop',
    iat: now,
    exp: now + 300,
    ...claims,
  };
};

/** An HS256 access token (RFC 9068, `typ: at+jwt`) signed with a key; the run's key by default. */
const sign = (claims: Json, key = SECRET): string => {
  const text = `${encode({ alg: 'HS256', typ: 'at+jwt' })}.${encode(claimsOf(claims))}`;
  return `${text}.${signatureOf(text, key)}`;
};

const admin = sign({ sub: 'zofia-wojcik', roles: ['admin'] });
const mechanic = sign({ sub: 'jurgen-weissenborn', roles: ['mechanic'] });

/** The tokens of the scenarios. */
export const tokens = {
  /** The admin of the shop. */
  admin,
  /** A mechanic of the workshop. */
  mechanic,
  /** A customer. */
  customer: sign({ sub: 'ada-customer', roles: ['customer'] }),
  /** A signed-in user without a `roles` claim. */
  noRoles: sign({ sub: 'nobody' }),
  /** The admin's token, expired long ago. */
  expired: sign({ sub: 'zofia-wojcik', roles: ['admin'], iat: 1000, exp: 2000 }),
  /** The mechanic's token with `roles: ['admin']` written into its payload; the old signature. */
  forged: ((): string => {
    const [header, , signature] = mechanic.split('.');
    const payload = encode(claimsOf({ sub: 'jurgen-weissenborn', roles: ['admin'] }));
    return `${String(header)}.${payload}.${String(signature)}`;
  })(),
  /** An admin token signed with another key. */
  otherKey: sign({ sub: 'zofia-wojcik', roles: ['admin'] }, randomBytes(48).toString('base64url')),
  /** An admin token without a signature, `alg: none`. */
  unsigned: `${encode({ alg: 'none', typ: 'at+jwt' })}.${encode(claimsOf({ sub: 'zofia-wojcik', roles: ['admin'] }))}.`,
  /** An admin token of another issuer for another service, signed with the same key. */
  otherService: sign({
    sub: 'zofia-wojcik',
    roles: ['admin'],
    iss: 'https://id.other.example',
    aud: 'velo-payroll',
  }),
} as const;

/** What an application answered, with the challenge header of a 401. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
  readonly challenge: string | null;
}

/** Calls a route, with a bearer token when one is given. */
export const call = async (
  app: ShopApp,
  path: string,
  token?: string,
  method: 'GET' | 'POST' = 'GET',
): Promise<Answer> => {
  const response = await fetch(`${app.url}${path}`, {
    method,
    headers: token === undefined ? {} : { Authorization: `Bearer ${token}` },
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json') === true;
  return {
    status: response.status,
    body: isJson ? (JSON.parse(text) as unknown) : text,
    challenge: response.headers.get('www-authenticate'),
  };
};

/** The statuses of one route for several callers, in their order. */
export const statuses = async (
  app: ShopApp,
  path: string,
  callers: readonly (string | undefined)[],
): Promise<number[]> => {
  const answers: number[] = [];
  for (const token of callers) {
    answers.push((await call(app, path, token)).status);
  }
  return answers;
};

/** The fields of an error body that stay the same from call to call. */
export const errorOf = (body: unknown): Json => {
  const rest = { ...(body as Json) };
  delete rest['time'];
  delete rest['correlation'];
  return rest;
};
