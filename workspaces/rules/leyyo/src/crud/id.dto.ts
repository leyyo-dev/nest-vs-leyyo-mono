import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** The `:id` of a record's routes. */
@Fqn(FQN.of('Id'))
export class IdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
