import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** The run of a scenario, in the path: its records are kept under it. */
export class RunPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  run!: string;
}
