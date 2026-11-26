import { Module, type DynamicModule } from '@nestjs/common';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import type { IncomingMessage } from 'node:http';
import { createLoaders } from './customer.loader.ts';
import { CustomerFieldResolver } from './customer.resolver.ts';
import { LoadedCustomerFieldResolver } from './loaded-customer.resolver.ts';
import { OrderStore } from './order-store.ts';
import { OrdersResolver } from './orders.resolver.ts';
import { StatsController } from './stats.controller.ts';

/** The store, shared by the GraphQL module's context factory and the resolvers. */
@Module({ providers: [OrderStore], exports: [OrderStore] })
class StoreModule {}

/** What an entry point changes against the documented default. */
interface Variant {
  /** The DataLoader recipe: a loader per request from the context factory. */
  readonly isDataLoader?: boolean;
  /** `fieldResolverEnhancers: ['guards']`, which the documentation names for guards on fields. */
  readonly hasFieldGuards?: boolean;
}

/** The shop's orders over GraphQL: `@nestjs/graphql` code first, the Apollo driver. */
@Module({})
export class AppModule {
  /** The module of an entry point; `{}` is the documented default setup. */
  static of(variant: Variant): DynamicModule {
    return {
      module: AppModule,
      imports: [
        StoreModule,
        GraphQLModule.forRootAsync<ApolloDriverConfig>({
          driver: ApolloDriver,
          imports: [StoreModule],
          inject: [OrderStore],
          useFactory: (store: OrderStore): ApolloDriverConfig => ({
            autoSchemaFile: true,
            ...(variant.hasFieldGuards === true ? { fieldResolverEnhancers: ['guards'] } : {}),
            context: ({ req }: { req: IncomingMessage }) => ({
              req,
              ...(variant.isDataLoader === true ? { loaders: createLoaders(store) } : {}),
            }),
          }),
        }),
      ],
      controllers: [StatsController],
      providers: [
        OrdersResolver,
        variant.isDataLoader === true ? LoadedCustomerFieldResolver : CustomerFieldResolver,
      ],
    };
  }
}
