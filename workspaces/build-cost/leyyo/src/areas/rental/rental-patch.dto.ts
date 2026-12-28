import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../leyyo/namespace.ts';
import { NewRentalDto } from './new-rental.dto.ts';

/** The changed fields of a rental and its id. */
@Fqn(FQN)
export class RentalPatchDto extends PartialType(NewRentalDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  rentalId!: string;
}
