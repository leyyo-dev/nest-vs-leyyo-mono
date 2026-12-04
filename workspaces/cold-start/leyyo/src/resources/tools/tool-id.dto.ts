import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a tool in the path. */
@Fqn(FQN)
export class ToolIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  toolId!: string;
}
