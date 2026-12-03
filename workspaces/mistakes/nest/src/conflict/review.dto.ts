import { IsString } from 'class-validator';

/** The body of `POST /bikes/:id/reviews`. */
export class NewReviewDto {
  @IsString()
  comment: string;
}

/** A review as the shop shows it. */
export interface Review {
  bikeId: string;
  comment: string;
}
