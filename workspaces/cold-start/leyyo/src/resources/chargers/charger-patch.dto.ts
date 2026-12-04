import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewChargerDto } from './new-charger.dto.ts';

/** The changed fields of a charger and its id. */
@Fqn(FQN)
export class ChargerPatchDto extends PartialType(NewChargerDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  chargerId!: string;
}
