/** The body of `POST /bikes/:id/reviews`; the mistake: `comment` has no validation decorator. */
export class NewReviewDto {
  comment: string;
}

/** A review as the shop shows it. */
export interface Review {
  bikeId: string;
  comment: string;
}
