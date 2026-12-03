import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import type { BikeDto } from './bike.dto.ts';

/** A branch with the bikes on its floor; a bike shows no branch, so the answer has no cycle. */
export class BranchDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  city!: string;
  @Field('velo.shop.Bike[]')
  bikes!: BikeDto[];
}

/** `GET /branches/:id`. */
export class BranchIdDto {
  @Path()
  @Field('leyyo.core.PlainText')
  id!: string;
}
