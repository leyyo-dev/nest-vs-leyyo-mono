import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** The fields of a GitHub `push` event the shop reads. */
@Fqn(FQN.of('PushEvent'))
export class PushEventDto {
  /** The branch that was pushed, `refs/heads/main`. */
  @Field('leyyo.core.PlainText')
  ref!: string;
  /** The commit the branch points to after the push. */
  @Field('leyyo.core.PlainText')
  after!: string;
}

/** How many pushes the handler ran for. */
export interface PushCount {
  count: number;
}

/** How many pushes the handler ran for. */
@Fqn(FQN.of('PushCount'))
export class PushCountDto implements PushCount {
  @Field('leyyo.core.Integer')
  count!: number;
}
