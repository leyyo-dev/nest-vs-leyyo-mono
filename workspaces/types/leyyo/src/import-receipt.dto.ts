import { Field, Fqn } from '@leyyo/core';
import { FQN } from './leyyo/namespace.ts';

/** What an import answers: how many bikes it took, the names it read and the keys nobody declared. */
@Fqn(FQN.of('ImportReceipt'))
export class ImportReceiptDto {
  @Field('leyyo.core.Integer')
  imported!: number;
  @Field('leyyo.core.PlainText[]')
  names!: string[];
  @Field('string[]')
  extraKeys!: string[];
}
