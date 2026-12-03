import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ClsModule } from 'nestjs-cls';
import { OrdersModule } from '../orders/orders.module.ts';
import { HandlerInterceptor } from './handler.interceptor.ts';
import { TraceFilter } from './trace.filter.ts';

/** The id of a call, as the README of nestjs-cls writes it: the caller's header, else a new id. */
const idOf = (req: IncomingMessage): string => {
  const given = req.headers['correlation-id'];
  return typeof given === 'string' && given !== '' ? given : randomUUID();
};

/**
 * What a team builds for a traceable 500 on the built-in logger: the id of the call in the store of
 * nestjs-cls, an interceptor for the handler's name and a filter that logs and answers them.
 */
@Module({
  imports: [
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- nestjs-cls declares its options as classes and documents them as object literals
    ClsModule.forRoot({
      global: true,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the same for the options of its middleware
      middleware: { mount: true, generateId: true, idGenerator: idOf },
    }),
    OrdersModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: HandlerInterceptor },
    { provide: APP_FILTER, useClass: TraceFilter },
  ],
})
export class AppModule {}
