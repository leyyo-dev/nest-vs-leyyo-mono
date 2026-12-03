import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import type { DecoratorUse } from './decorator-use.ts';

/** The answer of a lookup of uses. */
@Fqn(FQN.of('DecoratorUses'))
export class DecoratorUsesDto {
  @Field('velo.shop.DecoratorUse[]')
  uses!: readonly DecoratorUse[];
}
