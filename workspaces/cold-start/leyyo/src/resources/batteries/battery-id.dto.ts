import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a battery in the path. */
@Fqn(FQN)
export class BatteryIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  batteryId!: string;
}
