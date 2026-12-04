import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a crank in the path. */
@Fqn(FQN)
export class CrankIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  crankId!: string;
}
