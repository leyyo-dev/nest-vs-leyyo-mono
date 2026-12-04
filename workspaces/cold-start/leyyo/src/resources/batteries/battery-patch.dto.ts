import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewBatteryDto } from './new-battery.dto.ts';

/** The changed fields of a battery and its id. */
@Fqn(FQN)
export class BatteryPatchDto extends PartialType(NewBatteryDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  batteryId!: string;
}
