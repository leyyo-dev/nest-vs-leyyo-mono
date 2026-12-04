import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewSensorDto } from './new-sensor.dto.ts';

/** The changed fields of a sensor and its id. */
@Fqn(FQN)
export class SensorPatchDto extends PartialType(NewSensorDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  sensorId!: string;
}
