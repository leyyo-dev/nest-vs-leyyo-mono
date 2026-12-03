import { Dto, Field } from '@leyyo/core';

/** `POST /reviews`: a field the DTO does not know is refused, not dropped. */
@Dto({ extra: 'reject' })
export class NewReviewDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  rating!: number;
  @Field('leyyo.core.PlainText')
  text!: string;
}

/** A review as the shop shows it. */
export class ReviewDto {
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.Integer')
  rating!: number;
  @Field('leyyo.core.PlainText')
  text!: string;
  @Field('boolean')
  isVerified!: boolean;
}
