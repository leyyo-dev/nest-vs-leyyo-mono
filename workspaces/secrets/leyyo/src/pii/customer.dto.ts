import { Field, Fqn, Pii } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** A customer of the web shop; `email`, `phone` and `taxNo` are personal data. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('leyyo.core.Email')
  @Pii()
  email!: string;
  @Field('leyyo.core.PlainText')
  @Pii()
  phone!: string;
  @Field('leyyo.core.PlainText')
  @Pii()
  taxNo!: string;
}

/** Customers that come in together. */
@Fqn(FQN.of('CustomerBatch'))
export class CustomerBatchDto {
  @Field('velo.shop.Customer[]')
  customers!: CustomerDto[];
}

/** The answer of every route of the topic. */
@Fqn(FQN.of('Saved'))
export class SavedDto {
  @Field('leyyo.core.PlainText')
  id!: string;
}

/** What the handlers return. */
export interface Saved {
  readonly id: string;
}
