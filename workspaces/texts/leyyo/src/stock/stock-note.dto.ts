import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `GET /stock/:sku/note`. */
@Fqn(FQN.of('StockNoteQuery'))
export class StockNoteQueryDto {
  @Path()
  @Field('leyyo.core.PlainText')
  sku!: string;
}

/** The note of a bike on the wire. */
@Fqn(FQN.of('StockNote'))
export class StockNoteDto {
  @Field('leyyo.core.PlainText')
  locale!: string;
  @Field('leyyo.core.PlainText | undefined')
  left?: string;
  @Field('leyyo.core.PlainText | undefined')
  price?: string;
  @Field('leyyo.core.PlainText | undefined')
  restock?: string;
  @Field('leyyo.core.PlainText | undefined')
  delivery?: string;
}
