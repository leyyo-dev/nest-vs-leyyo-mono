import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Metadata } from '@grpc/grpc-js';
import type { ExecutionContext } from '@nestjs/common';
import { KafkaContext } from '@nestjs/microservices';
import { ClsModule, type ClsService } from 'nestjs-cls';
import type { ShopStore } from './shop-store.ts';

/** A WebSocket client with what the gateway kept of its upgrade request. */
export interface KnownSocket {
  correlationId?: string;
  language?: string;
}

const firstOf = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;

const languageOf = (value: unknown): string | undefined => firstOf(value)?.split(',')[0]?.trim();

/** The id and the language of a call that is no HTTP request: a Kafka message, a gRPC call, a WebSocket message. */
const setupOf = (cls: ClsService<ShopStore>, context: ExecutionContext): void => {
  if (context.getType() === 'ws') {
    const client = context.switchToWs().getClient<KnownSocket>();
    cls.set('language', client.language);
    return;
  }
  const rpc = context.switchToRpc().getContext<KafkaContext | Metadata>();
  const language =
    rpc instanceof KafkaContext
      ? rpc.getMessage().headers?.['accept-language']
      : rpc.get('accept-language')[0];
  cls.set('language', language?.toString());
};

const idOfContext = (context: ExecutionContext): string => {
  if (context.getType() === 'ws') {
    return context.switchToWs().getClient<KnownSocket>().correlationId ?? randomUUID();
  }
  const rpc = context.switchToRpc().getContext<KafkaContext | Metadata>();
  const given =
    rpc instanceof KafkaContext
      ? rpc.getMessage().headers?.['correlation-id']?.toString()
      : rpc.get('correlation-id')[0]?.toString();
  return firstOf(given) ?? randomUUID();
};

/**
 * nestjs-cls as its README sets it up: the middleware opens the store of every HTTP request
 * (GraphQL included) with the caller's `Correlation-Id` or a new id, and answers it; the
 * interceptor, put on the handlers no middleware runs for (`@UseInterceptors(ClsInterceptor)`),
 * does the same from a Kafka message, the metadata of a gRPC call or a WebSocket client.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- nestjs-cls declares its options as classes and documents them as object literals
export const ShopClsModule = ClsModule.forRoot({
  global: true,
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the same for the options of its middleware
  middleware: {
    mount: true,
    generateId: true,
    idGenerator: (req: IncomingMessage) => firstOf(req.headers['correlation-id']) ?? randomUUID(),
    setup: (cls: ClsService<ShopStore>, req: IncomingMessage, res: ServerResponse) => {
      res.setHeader('Correlation-Id', cls.getId());
      cls.set('language', languageOf(req.headers['accept-language']));
    },
  },
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the same for the options of its interceptor
  interceptor: { generateId: true, idGenerator: idOfContext, setup: setupOf },
});
