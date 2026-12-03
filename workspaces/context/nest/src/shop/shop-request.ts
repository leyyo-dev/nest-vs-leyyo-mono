import type { IncomingMessage } from 'node:http';

/** A request once the middleware and the guard have run. */
export interface ShopRequest extends IncomingMessage {
  /** Set by `CorrelationMiddleware`. */
  correlationId?: string;
  /** The payload of the verified token, set by `AuthGuard`. */
  user?: { readonly sub: string };
}
