import { Field, Fqn } from '@leyyo/core';
import { PageQuery, Query } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The list of the stock: a page of it, of one branch or of all. */
@Fqn(FQN.of('StockQuery'))
export class StockQueryDto extends PageQuery {
  @Query()
  @Field('leyyo.core.PlainText | undefined')
  branch?: string;
}
