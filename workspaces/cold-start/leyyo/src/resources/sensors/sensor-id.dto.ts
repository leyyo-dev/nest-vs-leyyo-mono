import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a sensor in the path. */
@Fqn(FQN)
export class SensorIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  sensorId!: string;
}
