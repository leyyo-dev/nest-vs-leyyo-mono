import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewChainDto } from './new-chain.dto.ts';

/** The changed fields of a chain and its id. */
@Fqn(FQN)
export class ChainPatchDto extends PartialType(NewChainDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  chainId!: string;
}
