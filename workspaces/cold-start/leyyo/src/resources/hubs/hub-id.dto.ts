import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a hub in the path. */
@Fqn(FQN)
export class HubIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  hubId!: string;
}
