import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * `@nestjs/graphql` code first on the Apollo driver, with the context the throttler's
 * documentation asks for on Apollo and Express: the request and the response.
 */
export const ShopGraphqlModule = GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: true,
  context: ({ req, res }: { req: IncomingMessage; res: ServerResponse }) => ({ req, res }),
});
