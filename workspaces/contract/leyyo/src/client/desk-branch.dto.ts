import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** `GET /desk/branches/:branch`. */
export class DeskBranchDto {
  @Path()
  @Field('leyyo.core.PlainText')
  branch!: string;
}
