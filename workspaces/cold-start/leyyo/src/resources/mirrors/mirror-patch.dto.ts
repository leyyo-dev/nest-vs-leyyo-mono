import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewMirrorDto } from './new-mirror.dto.ts';

/** The changed fields of a mirror and its id. */
@Fqn(FQN)
export class MirrorPatchDto extends PartialType(NewMirrorDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  mirrorId!: string;
}
