import { defineAslRules } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** What a call of the shop knows beside the framework's own fields. */
interface ShopCtx {
  userId: string;
}

/** The context fields of the application: the user of the call, set once per call. */
export const shopCtx = defineAslRules<ShopCtx>(FQN.of('Ctx'), {
  userId: { type: 'leyyo.core.PlainText', setOnce: true },
});
