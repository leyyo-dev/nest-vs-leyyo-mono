import { Field, Fqn, PartialType } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';
import { NewToolDto } from './new-tool.dto.ts';

/** The changed fields of a tool and its id. */
@Fqn(FQN)
export class ToolPatchDto extends PartialType(NewToolDto) {
  @Path()
  @Field('leyyo.core.PlainText')
  toolId!: string;
}
