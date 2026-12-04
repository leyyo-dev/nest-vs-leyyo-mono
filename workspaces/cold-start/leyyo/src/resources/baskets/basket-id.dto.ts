import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a basket in the path. */
@Fqn(FQN)
export class BasketIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  basketId!: string;
}
