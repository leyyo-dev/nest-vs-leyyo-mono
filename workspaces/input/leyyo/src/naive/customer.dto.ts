import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** A customer profile as the shop shows it. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.PlainText')
  email!: string;
  @Field("'customer' | 'admin'")
  role!: 'customer' | 'admin';
  @Field('leyyo.core.Integer')
  creditCents!: number;
}

/** `PATCH /customers/:id`: every field optional; `role` is here because an admin may change it. */
@Fqn(FQN.of('CustomerPatch'))
export class CustomerPatchDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText | undefined')
  name?: string;
  @Field('leyyo.core.PlainText | undefined')
  email?: string;
  @Field("'customer' | 'admin' | undefined")
  role?: 'customer' | 'admin';
}
