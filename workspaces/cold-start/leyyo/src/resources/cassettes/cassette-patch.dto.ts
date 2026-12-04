import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewCassetteDto } from './new-cassette.dto.ts';

/** The changed fields of a cassette and its id. */
@Fqn(FQN)
export class CassettePatchDto extends PartialType(NewCassetteDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  cassetteId!: string;
}
