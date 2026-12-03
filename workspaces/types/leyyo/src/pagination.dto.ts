import { Field, Fqn } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** How a list was cut. */
@Fqn(FQN.of('Pagination'))
export class PaginationDto {
  @Field('leyyo.core.Integer')
  limit!: number;
  @Field('leyyo.core.Integer')
  offset!: number;
  @Field('leyyo.core.Integer')
  total!: number;
}
