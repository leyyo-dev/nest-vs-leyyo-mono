import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { ServerResponse } from 'node:http';

/**
 * A signal that aborts when the connection closes before the answer was written whole: the
 * response is watched, not the request, whose `close` also comes once its body was read.
 */
export const GoneSignal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AbortSignal => {
    const response = context.switchToHttp().getResponse<ServerResponse | { raw: ServerResponse }>();
    const raw = 'raw' in response ? response.raw : response;
    const controller = new AbortController();
    raw.once('close', () => {
      if (!raw.writableFinished) {
        controller.abort();
      }
    });
    return controller.signal;
  },
);
