import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewHubDto } from './new-hub.dto.ts';

/** The changed fields of a hub and its id. */
@Fqn(FQN)
export class HubPatchDto extends PartialType(NewHubDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  hubId!: string;
}
