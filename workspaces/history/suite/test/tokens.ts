import { createHmac, randomBytes } from 'node:crypto';

type Json = Record<string, unknown>;

/** The key of this run's tokens: made when the suite starts, never written anywhere. */
const SECRET = randomBytes(48).toString('base64url');

/**
 * What the applications read their keys from: the key of the tokens (`SECURITY_JWT_SECRET` on
 * Leyyo, `JWT_SECRET` on NestJS) and the master key of Leyyo's data protection, each made for this
 * run.
 */
export const KEY_ENV = {
  SECURITY_JWT_SECRET: SECRET,
  JWT_SECRET: SECRET,
  PROTECT_MASTER_KEYS: randomBytes(32).toString('base64'),
};

const encode = (value: Json): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An HS256 access token (RFC 9068, `typ: at+jwt`) of a user of the shop, valid for five minutes. */
const sign = (sub: string): string => {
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

/** The two signed-in users of the scenarios, by their `sub`. */
export const USERS = { zofia: 'zofia-wojcik', jurgen: 'jurgen-weissenborn' } as const;

/** Their tokens. */
export const tokens = { zofia: sign(USERS.zofia), jurgen: sign(USERS.jurgen) } as const;
