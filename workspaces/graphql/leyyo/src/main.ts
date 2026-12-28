// The entry point: the shop's orders over GraphQL at `/graphql` (`GraphqlHttpHost` of
// `@leyyo/graphql-http` mounts every `@GraphqlResolver` there), with the bearer tokens of
// `token-security.ts` (`customer-token`, `staff-token`) for the note only the staff may read.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './token-security.ts';
import '@leyyo/graphql-http';
import './order.resolver.ts';
import './stats.controller.ts';
import { lifecycle } from '@leyyo/core';

await lifecycle.start();
