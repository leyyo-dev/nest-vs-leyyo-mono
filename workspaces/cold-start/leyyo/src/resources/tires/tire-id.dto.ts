import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a tire in the path. */
@Fqn(FQN)
export class TireIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  tireId!: string;
}
