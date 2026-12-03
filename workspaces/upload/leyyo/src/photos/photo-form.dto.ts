import { Field, Fqn } from '@leyyo/core';
import { Upload, type HttpFile } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** The media types a photo may have. */
export const PHOTO_TYPES = ['image/png', 'image/jpeg'] as const;

/** A photo with its text fields, as the shelf takes it from any of the forms. */
export interface PhotoForm {
  photo: HttpFile;
  caption: string;
  position: number;
}

/** The form of a photo: the file, its caption and its place in the gallery of the bike. */
@Fqn(FQN.of('PhotoForm'))
export class PhotoFormDto implements PhotoForm {
  @Upload({ types: PHOTO_TYPES })
  @Field('leyyo.http.HttpFile')
  photo!: HttpFile;
  @Field('leyyo.core.PlainText<{ min: 1, max: 80 }>')
  caption!: string;
  @Field('leyyo.core.Integer<{ min: 1, max: 20 }>')
  position!: number;
}
