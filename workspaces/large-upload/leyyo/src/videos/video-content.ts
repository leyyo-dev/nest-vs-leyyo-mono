import { Field, Fqn } from '@leyyo/core';
import { MediaTypeIn } from '@leyyo/file-upload';
import { FQN } from '../shop/namespace.ts';
import { VIDEO_TYPES } from './video-form.dto.ts';

/** What the content of a video must be: `@leyyo/file-probe` fills it from the magic bytes. */
@Fqn(FQN.of('VideoContent'))
export class VideoContent {
  @Field('string')
  @MediaTypeIn({ allow: [...VIDEO_TYPES] })
  mediaType!: string;
  @Field('number')
  sizeBytes!: number;
}
