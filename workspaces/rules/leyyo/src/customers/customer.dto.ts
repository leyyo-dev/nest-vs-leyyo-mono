import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A customer as the shop shows it. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.Email')
  email!: string;
}

/** `POST /customers`. */
@Fqn(FQN.of('NewCustomer'))
export class NewCustomerDto {
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.Email')
  email!: string;
}
