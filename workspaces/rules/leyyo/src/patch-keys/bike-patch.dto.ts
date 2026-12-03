import { Field, Fqn } from '@leyyo/core';
import { IdDto } from '../crud/id.dto.ts';
import { FQN } from '../shop/namespace.ts';

/** A `PATCH` body written as a class of its own: the `:id` and every field optional. */
@Fqn(FQN.of('BikePatch'))
export class BikePatchDto extends IdDto {
  @Field('leyyo.core.PlainText | undefined')
  model?: string;
  @Field('leyyo.core.Integer | undefined')
  priceCents?: number;
}
