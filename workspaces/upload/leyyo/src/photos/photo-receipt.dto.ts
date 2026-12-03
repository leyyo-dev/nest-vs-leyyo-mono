import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop kept of a photo, as the handlers write it. */
export interface PhotoReceipt {
  /** The name of the file in the photo folder. */
  storedName: string;
  /** The file name the client sent. */
  clientName: string;
  type: string;
  size: number;
  /** Whether the handler got the file as a temp file on disk. */
  isOnDisk: boolean;
  caption: string;
  position: number;
}

/** The answer to an uploaded photo. */
@Fqn(FQN.of('PhotoReceipt'))
export class PhotoReceiptDto implements PhotoReceipt {
  @Field('leyyo.core.PlainText')
  storedName!: string;
  @Field('leyyo.core.PlainText')
  clientName!: string;
  @Field('leyyo.core.PlainText')
  type!: string;
  @Field('leyyo.core.Integer')
  size!: number;
  @Field('boolean')
  isOnDisk!: boolean;
  @Field('leyyo.core.PlainText')
  caption!: string;
  @Field('leyyo.core.Integer')
  position!: number;
}
