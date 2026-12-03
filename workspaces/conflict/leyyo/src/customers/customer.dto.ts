import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `POST /customers`: a new customer of a shop, with the number of the loyalty card it hands out. */
@Fqn(FQN.of('NewCustomer'))
export class NewCustomerDto {
  @Field('leyyo.core.Email')
  email!: string;
  @Field('leyyo.core.PlainText')
  phone!: string;
  @Field('leyyo.core.PlainText')
  shop!: string;
  @Field('leyyo.core.PlainText')
  cardNo!: string;
}

/** `PATCH /customers/:id`: a new email of a customer. */
@Fqn(FQN.of('CustomerEmail'))
export class CustomerEmailDto {
  @Path()
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.Email')
  email!: string;
}

/** A stored customer. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.Email')
  email!: string;
  @Field('leyyo.core.PlainText')
  phone!: string;
  @Field('leyyo.core.PlainText')
  shop!: string;
  @Field('leyyo.core.PlainText')
  cardNo!: string;
}

/** A row of `nvl_conflict.customers`, as the statements of the repository read it. */
export interface Customer {
  readonly id: number;
  readonly email: string;
  readonly phone: string;
  readonly shop: string;
  readonly cardNo: string;
}
