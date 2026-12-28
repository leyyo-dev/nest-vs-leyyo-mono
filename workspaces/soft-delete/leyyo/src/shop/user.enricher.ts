import { CALL_REQUEST, defineEnricher } from '@leyyo/core';
import { shopCtx } from './shop-ctx.ts';
import { FQN } from './namespace.ts';

/**
 * Reads the user of the caller from the `User-Id` header: a stand-in for the subject of a token,
 * the same on the NestJS side. A call without the header has no user.
 */
export const userEnricher = defineEnricher({ fqn: FQN.of('User'), contexts: ['http'] });
userEnricher.setCallback((ctx) => {
  const user = ctx.find(CALL_REQUEST)?.headers['user-id'];
  if (typeof user === 'string') {
    shopCtx.set('userId', user);
  }
});
