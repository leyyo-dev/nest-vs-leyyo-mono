import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop tells about itself. */
@Fqn(FQN.of('ShopInfo'))
export class ShopInfoDto {
  @Field('leyyo.core.PlainText')
  currency!: string;
  @Field('leyyo.core.Integer')
  maxItems!: number;
}

/** What the handler returns. */
export interface ShopInfo {
  readonly currency: string;
  readonly maxItems: number;
}
