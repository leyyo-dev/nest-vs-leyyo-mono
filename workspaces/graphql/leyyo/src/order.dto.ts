import { Field, Fqn } from '@leyyo/core';
import { CanView } from '@leyyo/security';
import { FQN } from './leyyo/namespace.ts';

/** A customer as the shop shows it. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.PlainText')
  familyName!: string;
}

/** An order; its note is for the staff only, so a caller of another role reads `null`. */
@Fqn(FQN.of('Order'))
export class OrderDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  // The parents of a batch field are the answers as their DTO shapes them, so the customer's id
  // is a field of the order, as the use case of graphql-mono writes it; without it the batch
  // field fails with `leyyo.graphql.parent-field-unknown`, naming OrderDto and customerId.
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Integer')
  totalCents!: number;
  @CanView({ role: ['staff'] })
  @Field('leyyo.core.PlainText | undefined')
  internalNote?: string;
}

/** `order(id)`. */
export class OrderIdDto {
  @Field('leyyo.core.PlainText')
  id!: string;
}
