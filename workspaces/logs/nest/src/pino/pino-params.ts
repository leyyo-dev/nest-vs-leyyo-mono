import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ecsFormat } from '@elastic/ecs-pino-format';
import type { Params } from 'nestjs-pino';
import { pino } from 'pino';
import type { ShopRequest } from '../shop/shop-user.ts';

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

/** The user of the request on the ECS field `user.id`, once the guard has verified the token. */
const customProps = (req: IncomingMessage): Record<string, unknown> => {
  const user = (req as IncomingMessage & ShopRequest).user;
  return user === undefined ? {} : { user: { id: user.sub } };
};

/** The address of the customer and the token of the caller, where the first lines showed them. */
const REDACT = ['order.email', 'reserve.email', 'req.headers.authorization'];

/**
 * nestjs-pino writing Elastic Common Schema: `ecsFormat` of `@elastic/ecs-pino-format` as its
 * documentation sets it up for pino-http (`convertReqRes`), with the name of the service.
 */
export const pinoParamsOf = (serviceName: string): Params => ({
  pinoHttp: {
    logger: pino({ ...ecsFormat({ convertReqRes: true, serviceName }), redact: REDACT }),
    genReqId,
    customProps,
  },
});
