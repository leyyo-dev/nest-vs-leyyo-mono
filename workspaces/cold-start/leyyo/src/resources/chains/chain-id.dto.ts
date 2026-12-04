import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a chain in the path. */
@Fqn(FQN)
export class ChainIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  chainId!: string;
}
