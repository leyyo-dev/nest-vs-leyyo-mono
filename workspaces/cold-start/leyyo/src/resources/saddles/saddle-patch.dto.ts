import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewSaddleDto } from './new-saddle.dto.ts';

/** The changed fields of a saddle and its id. */
@Fqn(FQN)
export class SaddlePatchDto extends PartialType(NewSaddleDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  saddleId!: string;
}
