import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a helmet in the path. */
@Fqn(FQN)
export class HelmetIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  helmetId!: string;
}
