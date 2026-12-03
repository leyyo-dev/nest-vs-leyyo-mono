import { Field, Fqn } from '@leyyo/core';
import { Upload, type HttpFile } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';
import { PHOTO_TYPES, type PhotoForm } from './photo-form.dto.ts';

/** The largest thumbnail: 4 MiB. */
const THUMBNAIL_LIMIT_BYTES = 4 * 1024 * 1024;

/** The form of a thumbnail: a photo with a size limit of its own. */
@Fqn(FQN.of('ThumbnailForm'))
export class ThumbnailFormDto implements PhotoForm {
  @Upload({ maxSizeBytes: THUMBNAIL_LIMIT_BYTES, types: PHOTO_TYPES })
  @Field('leyyo.http.HttpFile')
  photo!: HttpFile;
  @Field('leyyo.core.PlainText<{ min: 1, max: 80 }>')
  caption!: string;
  @Field('leyyo.core.Integer<{ min: 1, max: 20 }>')
  position!: number;
}
