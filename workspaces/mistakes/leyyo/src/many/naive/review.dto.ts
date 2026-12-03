import { Field, Fqn } from '@leyyo/core';
import { Body, Path } from '@leyyo/common-http';
import { FQN } from '../../shop/namespace.ts';

/** `POST /bikes/:id/reviews`; the mistake: the id is said to come from the path and from the body. */
@Fqn(FQN.of('NewReview'))
export class NewReviewDto {
  @Path()
  @Body()
  @Field('leyyo.core.PlainText')
  id!: string;
  @Field('leyyo.core.PlainText')
  comment!: string;
}

/** A review as the shop shows it. */
@Fqn(FQN.of('Review'))
export class ReviewDto {
  @Field('leyyo.core.PlainText')
  bikeId!: string;
  @Field('leyyo.core.PlainText | undefined')
  comment?: string;
}

/** What the handler of a new review returns. */
export interface Review {
  readonly bikeId: string;
  readonly comment: string;
}
