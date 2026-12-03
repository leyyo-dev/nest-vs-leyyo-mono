import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { ShopRequest } from '../shop/shop-request.ts';

/**
 * A class middleware, as the Middleware chapter writes one: takes the caller's `Correlation-Id`
 * or makes one, keeps it on the request and answers it.
 */
@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  /** Runs before the guards and the handler of every HTTP request. */
  use(req: ShopRequest, res: ServerResponse, next: () => void): void {
    const given = req.headers['correlation-id'];
    req.correlationId = typeof given === 'string' && given !== '' ? given : randomUUID();
    res.setHeader('Correlation-Id', req.correlationId);
    next();
  }
}
