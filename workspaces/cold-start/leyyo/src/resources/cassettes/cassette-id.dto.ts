import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** The id of a cassette in the path. */
@Fqn(FQN)
export class CassetteIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  cassetteId!: string;
}
