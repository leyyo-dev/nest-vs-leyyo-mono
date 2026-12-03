import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** The fields of a bike a client writes. */
@Fqn(FQN.of('BikeFields'))
export class BikeFieldsDto {
  @Field('leyyo.core.PlainText')
  model!: string;
  @Field('leyyo.core.Integer')
  stock!: number;
  @Field('leyyo.core.Integer')
  price!: number;
}

/** `GET`, `DELETE` and `POST .../sell`: the id of a bike. */
@Fqn(FQN.of('BikeId'))
export class BikeIdDto {
  @Path()
  @Field('leyyo.core.Integer')
  id!: number;
}

/** `PUT /bikes/:id`: the whole bike as the client has it. */
@Fqn(FQN.of('BikePut'))
export class BikePutDto extends BikeFieldsDto {
  @Path()
  @Field('leyyo.core.Integer')
  id!: number;
}

/** `PATCH /bikes/:id`: the fields the client changed. */
@Fqn(FQN.of('BikePatch'))
export class BikePatchDto extends PartialType(BikeFieldsDto) {
  @Path()
  @Field('leyyo.core.Integer')
  id!: number;
}

/** A stored bike. */
@Fqn(FQN.of('BikeRow'))
export class BikeRowDto extends BikeFieldsDto {
  @Field('leyyo.core.Integer')
  id!: number;
  @Field('leyyo.core.Integer')
  version!: number;
}

/** A row of `nvl_lost_update.bikes`, as the statements of the repository read it. */
export interface BikeRow {
  readonly id: number;
  readonly model: string;
  readonly stock: number;
  readonly price: number;
  readonly version: number;
}
