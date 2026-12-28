import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../leyyo/namespace.ts';

/** The article a route is about, as a caller writes it. */
export interface Sku {
  sku: string;
}

/** The article a route is about. */
@Fqn(FQN.of('Sku'))
export class SkuDto implements Sku {
  @Path()
  @Field('leyyo.core.PlainText')
  sku!: string;
}
