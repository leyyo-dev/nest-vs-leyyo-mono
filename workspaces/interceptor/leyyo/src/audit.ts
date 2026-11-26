import { BaseError, callHandler, defineInterceptor, type MiddlewareDef } from '@leyyo/core';

/** What an audit interceptor saw: the handler and its outcome (`ok` or the error's name). */
export interface AuditEntry {
  readonly wraps: 'handler' | 'call';
  readonly handler: string;
  readonly outcome: string;
}

/** Everything both audit interceptors saw, in order; `GET /audit` answers it. */
export const auditTrail: AuditEntry[] = [];

/** A global audit interceptor that records the outcome of every call it wraps. */
const auditOf = (wraps: 'handler' | 'call'): MiddlewareDef<undefined, 'interceptor'> => {
  const def = defineInterceptor({ fqn: `velo.shop.Audit-${wraps}`, contexts: ['http'], wraps });
  def.setCallback(async (_ctx, _options, call) => {
    const handler = callHandler.name ?? '?';
    try {
      const result = await call();
      auditTrail.push({ wraps, handler, outcome: 'ok' });
      return result;
    } catch (e) {
      auditTrail.push({ wraps, handler, outcome: BaseError.cast(e).name });
      throw e;
    }
  });
  return def;
};

/** The default interceptor: it wraps the handler, after the request checks. */
export const handlerAudit = auditOf('handler');
/** The interceptor around the whole call: the request checks too. */
export const callAudit = auditOf('call');
