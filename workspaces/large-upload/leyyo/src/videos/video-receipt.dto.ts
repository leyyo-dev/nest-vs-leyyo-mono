import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the shop kept of a video, as the handlers write it. */
export interface VideoReceipt {
  /** The name of the file in the video folder, or its key in the bucket. */
  storedName: string;
  /** The media type: the declared one of a form, the detected one of a checked or chunked upload. */
  type: string;
  size: number;
  /** Whether the handler got the file on disk (a temp file, or an object of the bucket). */
  isOnDisk: boolean;
  title: string;
}

/** The answer to an uploaded video. */
@Fqn(FQN.of('VideoReceipt'))
export class VideoReceiptDto implements VideoReceipt {
  @Field('leyyo.core.PlainText')
  storedName!: string;
  @Field('leyyo.core.PlainText')
  type!: string;
  @Field('leyyo.core.Integer')
  size!: number;
  @Field('boolean')
  isOnDisk!: boolean;
  @Field('leyyo.core.PlainText')
  title!: string;
}
