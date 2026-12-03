import { Field, Fqn } from '@leyyo/core';
import { Address } from './address.ts';
import { FQN } from '../../shop/namespace.ts';

/** The event of an issued invoice, with the address it is sent to. */
@Fqn(FQN.of('InvoiceIssued'))
export class InvoiceIssued {
  @Field('leyyo.core.PlainText')
  invoiceId!: string;
  @Field(Address)
  address!: Address;
}
