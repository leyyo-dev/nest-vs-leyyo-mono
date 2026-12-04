import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewKickstandDto } from './new-kickstand.dto.ts';

/** The changed fields of a kickstand and its id. */
@Fqn(FQN)
export class KickstandPatchDto extends PartialType(NewKickstandDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  kickstandId!: string;
}
