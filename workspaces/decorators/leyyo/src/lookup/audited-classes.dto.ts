import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** The answer of `GET /decorators/audited`. */
@Fqn(FQN.of('AuditedClasses'))
export class AuditedClassesDto {
  @Field('leyyo.core.PlainText[]')
  classes!: readonly string[];
}
