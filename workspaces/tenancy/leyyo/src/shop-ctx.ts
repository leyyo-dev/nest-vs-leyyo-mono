import { defineAslRules } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** What a call of the shops knows beside the framework's own fields. */
interface ShopCtx {
  tenantId: string;
}

/** The context fields of the application: the shop (tenant) of the call, set once per call. */
export const shopCtx = defineAslRules<ShopCtx>(FQN.of('Ctx'), {
  tenantId: { type: 'leyyo.core.PlainText', setOnce: true },
});
