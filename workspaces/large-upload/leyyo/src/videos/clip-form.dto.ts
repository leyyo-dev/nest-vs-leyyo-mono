import { Field, Fqn } from '@leyyo/core';
import { Upload, type HttpFile } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';
import { VIDEO_TYPES, type VideoForm } from './video-form.dto.ts';

/** The largest clip: 16 MiB. */
export const CLIP_LIMIT_BYTES = 16 * 1024 * 1024;

/** The form of a short clip: a video with a size limit of its own, far below the form's. */
@Fqn(FQN.of('ClipForm'))
export class ClipFormDto implements VideoForm {
  @Upload({ maxSizeBytes: CLIP_LIMIT_BYTES, types: VIDEO_TYPES })
  @Field('leyyo.http.HttpFile')
  video!: HttpFile;
  @Field('leyyo.core.PlainText<{ min: 1, max: 80 }>')
  title!: string;
}
