import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';

/** The id of a rental in the path. */
@Fqn(FQN)
export class RentalIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  rentalId!: string;
}
