import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** A customer as the shop shows it. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.Email')
  email!: string;
}
