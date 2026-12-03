import { Field, Fqn } from '@leyyo/core';
import { Address } from './address.ts';
import { FQN } from '../../shop/namespace.ts';

/** The event of a sent parcel, with the address it is brought to. */
@Fqn(FQN.of('ParcelSent'))
export class ParcelSent {
  @Field('leyyo.core.PlainText')
  parcelId!: string;
  @Field(Address)
  address!: Address;
}
