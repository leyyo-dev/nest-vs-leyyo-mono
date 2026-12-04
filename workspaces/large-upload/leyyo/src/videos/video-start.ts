import { Field, Fqn } from '@leyyo/core';
import { IsFileName, MediaTypeIn } from '@leyyo/file-upload';
import { FQN } from '../shop/namespace.ts';
import { VIDEO_TYPES } from './video-form.dto.ts';

/** What a client declares when it starts a chunked upload, before a byte is sent. */
@Fqn(FQN.of('VideoStart'))
export class VideoStart {
  @Field('string')
  @IsFileName()
  name!: string;
  @Field('string')
  @MediaTypeIn({ allow: [...VIDEO_TYPES] })
  mediaType!: string;
  @Field('number')
  sizeBytes!: number;
}
