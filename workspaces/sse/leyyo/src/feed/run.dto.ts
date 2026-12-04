import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What `GET /runs/:run` answers. */
@Fqn(FQN.of('Run'))
export class RunDto {
  @Field('leyyo.core.Integer')
  produced!: number;
  @Field('boolean')
  isStopped!: boolean;
}
