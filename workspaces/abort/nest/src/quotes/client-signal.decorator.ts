import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';

/**
 * A signal that aborts when the request closes, written by hand: NestJS has none. Fastify hands
 * the Node.js request over as `raw`.
 */
export const ClientSignal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AbortSignal => {
    const request = context.switchToHttp().getRequest<IncomingMessage | { raw: IncomingMessage }>();
    const raw = 'raw' in request ? request.raw : request;
    const controller = new AbortController();
    raw.once('close', () => {
      controller.abort();
    });
    return controller.signal;
  },
);
