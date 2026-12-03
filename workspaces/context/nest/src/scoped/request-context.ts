import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { KafkaContext } from '@nestjs/microservices';
import type { CallContext } from '../shop/call-context.ts';
import { constructed } from '../shop/constructions.ts';
import type { ShopRequest } from '../shop/shop-request.ts';
import { contextOf } from '../hand/context-of.ts';

/** What `REQUEST` holds in a microservice handler: the `RequestContext` of the Injection scopes chapter. */
interface RpcRequest {
  readonly pattern: unknown;
  readonly data: unknown;
  readonly context?: KafkaContext;
}

/**
 * The context of the running call from the injected request, as "Request provider" of the
 * Injection scopes chapter shows. That makes it, and every provider that injects it, one
 * instance per request.
 */
@Injectable({ scope: Scope.REQUEST })
export class RequestContext implements CallContext {
  constructor(@Inject(REQUEST) private readonly request: ShopRequest | RpcRequest) {
    constructed('RequestContext');
  }

  /** The id of the call. */
  get correlationId(): string | undefined {
    return this.read().correlationId;
  }

  /** The signed-in user of the call. */
  get caller(): string | undefined {
    return this.read().caller;
  }

  /** The language the caller asked for. */
  get language(): string | undefined {
    return this.read().language;
  }

  /**
   * Read on every use: the instance is made before the guards run, so `request.user` is not
   * there yet in the constructor. In a Kafka handler the request is `{ pattern, data }` and, on
   * NestJS 12, the context of the message.
   */
  private read(): CallContext {
    if ('headers' in this.request) {
      return contextOf(this.request);
    }
    const headers = this.request.context?.getMessage().headers ?? {};
    return {
      correlationId: headers['correlation-id']?.toString(),
      language: headers['accept-language']?.toString(),
    };
  }
}
