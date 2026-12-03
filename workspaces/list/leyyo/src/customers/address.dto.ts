import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Where a customer lives. */
@Fqn(FQN)
@Dto()
export class AddressDto {
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.PlainText')
  country!: string;
}
