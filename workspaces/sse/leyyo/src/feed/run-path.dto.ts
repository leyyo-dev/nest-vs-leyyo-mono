import { Field } from '@leyyo/core';
import { Path } from '@leyyo/common-http';

/** The run of a scenario, in the path. */
export class RunPathDto {
  @Path()
  @Field('leyyo.core.PlainText')
  run!: string;
}
