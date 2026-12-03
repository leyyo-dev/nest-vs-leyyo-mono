import { Field } from '@leyyo/core';

/** `POST /repairs`: a repair of a bike. */
export class RepairDto {
  @Field('leyyo.core.PlainText')
  repairId!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
}
