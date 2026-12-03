import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** One use of a decorator, as the routes answer it. */
@Fqn(FQN.of('DecoratorUse'))
export class DecoratorUseDto {
  @Field('leyyo.core.PlainText')
  className!: string;
  @Field('leyyo.core.PlainText | undefined')
  member?: string;
  @Field('leyyo.core.PlainText')
  decorator!: string;
  @Field('leyyo.core.PlainText | undefined')
  kind?: string;
  @Field('leyyo.core.PlainText | undefined')
  format?: string;
  @Field('leyyo.core.PlainText[] | undefined')
  roles?: readonly string[];
}
