import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewFrameDto } from './new-frame.dto.ts';

/** The changed fields of a frame and its id. */
@Fqn(FQN)
export class FramePatchDto extends PartialType(NewFrameDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  frameId!: string;
}
