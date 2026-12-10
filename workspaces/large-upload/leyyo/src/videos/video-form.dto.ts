import { Field, Fqn } from '@leyyo/core';
import { Upload, type HttpFile } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/**
 * The media types a ride video (or its poster) may have. `@Upload({ types })` checks the declared
 * type and, since the application imports `@leyyo/file-probe` (the chunked upload does), the
 * first bytes of the file against it.
 */
export const VIDEO_TYPES = ['video/mp4', 'image/png'] as const;

/** A video with its title, as the shelf takes it from any of the forms. */
export interface VideoForm {
  video: HttpFile;
  title: string;
}

/** The form of a ride video: the file and its title. */
@Fqn(FQN.of('VideoForm'))
export class VideoFormDto implements VideoForm {
  @Upload({ types: VIDEO_TYPES })
  @Field('leyyo.http.HttpFile')
  video!: HttpFile;
  @Field('leyyo.core.PlainText<{ min: 1, max: 80 }>')
  title!: string;
}
