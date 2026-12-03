import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { HttpModule } from '@nestjs/axios';
import { GraphQLModule } from '@nestjs/graphql';
import { JwtModule } from '@nestjs/jwt';
import { OutboxModule } from '@nestjs/outbox';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { IncomingMessage } from 'node:http';
import { StockRpcClient } from './clients.ts';
import { ENV } from './env.ts';

/**
 * What the orders service imports on every row: the HTTP client, the gRPC client, the queue
 * (`@nestjs/outbox` on PostgreSQL, as `workspaces/signup-email` chose), the scheduler, GraphQL
 * on Apollo with the request in its context, and the key of the tokens (`JWT_SECRET`).
 */
export const ORDERS_IMPORTS = [
  HttpModule,
  StockRpcClient,
  JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
  TypeOrmModule.forRoot({ type: 'postgres', ...ENV.database }),
  OutboxModule.forRoot({}),
  ScheduleModule.forRoot(),
  GraphQLModule.forRoot<ApolloDriverConfig>({
    driver: ApolloDriver,
    autoSchemaFile: true,
    context: ({ req }: { req: IncomingMessage }) => ({ req }),
  }),
];
