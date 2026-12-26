import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { CanUpdate, FieldAccess } from '@leyyo/security';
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

/**
 * `PATCH /customers/:id`: every field optional; `role` is here because an admin may change it, and
 * its field rule says so.
 * `creditCents` was added later, and its field rule was forgotten; the class denies the fields
 * without a rule (`@FieldAccess({ default: 'deny' })`, nvl-1017), so `name` and `email` say
 * who may write them, as the ability of the CASL row lists them.
 */
@Fqn(FQN.of('CustomerPatch'))
@FieldAccess({ default: 'deny' })
export class CustomerPatchDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
  @CanUpdate({ role: ['customer', 'admin'] })
  @Field('leyyo.core.PlainText | undefined')
  name?: string;
  @CanUpdate({ role: ['customer', 'admin'] })
  @Field('leyyo.core.PlainText | undefined')
  email?: string;
  @CanUpdate({ role: ['admin'] })
  @Field("'customer' | 'admin' | undefined")
  role?: 'customer' | 'admin';
  @Field('leyyo.core.Integer | undefined')
  creditCents?: number;
}
