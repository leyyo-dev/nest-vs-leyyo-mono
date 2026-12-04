import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewLightDto } from './new-light.dto.ts';

/** The changed fields of a light and its id. */
@Fqn(FQN)
export class LightPatchDto extends PartialType(NewLightDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  lightId!: string;
}
