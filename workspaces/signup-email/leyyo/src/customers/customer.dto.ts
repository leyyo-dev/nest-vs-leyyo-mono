import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** Who signs up: the address, the name the mail greets and the language it is written in. */
@Fqn(FQN.of('NewCustomer'))
export class NewCustomerInput {
  @Field('leyyo.core.Email')
  email!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.PlainText')
  language!: string;
}

/** The customer the shop made. */
@Fqn(FQN.of('Customer'))
@Dto()
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
}

/** The data of a job of `customers.send-welcome`. */
@Fqn(FQN.of('WelcomeMail'))
export class WelcomeMailInput {
  @Field('leyyo.core.PlainText')
  customerId!: string;
  @Field('leyyo.core.Email')
  email!: string;
  @Field('leyyo.core.PlainText')
  name!: string;
  @Field('leyyo.core.PlainText')
  language!: string;
}

/** A welcome e-mail the queue gave up. `reason` is the name of the error's class. */
@Fqn(FQN.of('FailedMail'))
@Dto()
export class FailedMailDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.Integer')
  attempts!: number;
  @Field('leyyo.core.PlainText')
  reason!: string;
}
