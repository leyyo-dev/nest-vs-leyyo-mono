import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';

/**
 * The request id as the README of pino-http writes it, with the header of this shop: the caller's
 * `Correlation-Id` when there is one, else a new id; either way sent back in the answer.
 */
const genReqId = (req: IncomingMessage, res: ServerResponse): string => {
  const given = req.headers['correlation-id'];
  const id = typeof given === 'string' && given !== '' ? given : randomUUID();
  res.setHeader('Correlation-Id', id);
  return id;
};

/** The personal fields of a checkout, where the first logs showed them. */
const REDACT = ['err.params.customer.email', 'err.params.notify', 'req.query.notify', 'req.url'];

/** `SHOP_PINO=tuned`: the request id from the header and pino's `redact`; else the defaults. */
export const pinoOptionsOf = (mode: string | undefined): Params =>
  mode === 'tuned' ? { pinoHttp: { genReqId, redact: REDACT } } : {};
