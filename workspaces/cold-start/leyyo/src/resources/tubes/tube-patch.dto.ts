import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewTubeDto } from './new-tube.dto.ts';

/** The changed fields of a tube and its id. */
@Fqn(FQN)
export class TubePatchDto extends PartialType(NewTubeDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  tubeId!: string;
}
