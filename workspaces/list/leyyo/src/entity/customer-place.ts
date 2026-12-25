import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where a customer of the entity row lives; `@Filterable` on `address` covers its fields. */
@Fqn(FQN)
@Dto()
export class CustomerPlace {
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.PlainText')
  country!: string;
}
