import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a light in the path. */
@Fqn(FQN)
export class LightIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  lightId!: string;
}
