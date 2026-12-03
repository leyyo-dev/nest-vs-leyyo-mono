import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';
import { AddressDto } from './address.dto.ts';

/** A customer of the shop, as the API answers it. */
@Fqn(FQN)
@Dto()
export class CustomerDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  givenName!: string;
  @Field('leyyo.core.PlainText')
  email!: string;
  @Field(AddressDto)
  address!: AddressDto;
  @Field('leyyo.core.Integer')
  points!: number;
  @Field('boolean')
  isMember!: boolean;
  @Field('leyyo.core.PlainText')
  joinedAt!: string;
}
