import type { CallContext } from '../shop/call-context.ts';
import type { ShopRequest } from '../shop/shop-request.ts';

/** What a handler reads from its request, to hand it down to the services. */
export const contextOf = (request: ShopRequest): CallContext => ({
  correlationId: request.correlationId,
  caller: request.user?.sub,
  language: request.headers['accept-language']?.split(',')[0]?.trim(),
});

/** The headers that carry a context to the next service over HTTP. */
export const headersOf = (context: CallContext): Record<string, string> => ({
  ...(context.correlationId === undefined ? {} : { 'Correlation-Id': context.correlationId }),
  ...(context.language === undefined ? {} : { 'Accept-Language': context.language }),
});
