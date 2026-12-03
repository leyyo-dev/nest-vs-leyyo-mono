import { Field, Fqn } from '@leyyo/core';
import { Path, Query } from '@leyyo/common-http';
import { BikePutDto } from '../bikes/bike.dto.ts';
import { FQN } from '../shop/namespace.ts';

/** `PUT /checked/bikes/:id`: the whole bike and the version the client read. */
@Fqn(FQN.of('CheckedBikePut'))
export class CheckedBikePutDto extends BikePutDto {
  @Field('leyyo.core.Integer')
  version!: number;
}

/** `DELETE /checked/bikes/:id?version=`: the bike and the version the client read. */
@Fqn(FQN.of('CheckedBikeDelete'))
export class CheckedBikeDeleteDto {
  @Path()
  @Field('leyyo.core.Integer')
  id!: number;
  @Query()
  @Field('leyyo.core.Integer')
  version!: number;
}
