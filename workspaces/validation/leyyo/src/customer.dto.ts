import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from './leyyo/namespace.ts';

/** A customer as the shop shows it: what it answers is a whitelist, so no password hash. */
@Fqn(FQN.of('Customer'))
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.PlainText')
  familyName!: string;
  @Field('leyyo.core.PlainText')
  email!: string;
  @Field('leyyo.core.PlainText | undefined')
  nickname?: string;
  @Field('boolean')
  isAdmin!: boolean;
}

/** `PATCH /customers/:id`: every field optional; `null` is no value of `string | undefined`. */
export class CustomerPatchDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText | undefined')
  nickname?: string;
}

/** `POST /customers`: a sign-up. */
export class NewCustomerDto {
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.PlainText')
  familyName!: string;
  @Field('leyyo.core.PlainText')
  email!: string;
  @Field('leyyo.core.PlainText')
  password!: string;
}
