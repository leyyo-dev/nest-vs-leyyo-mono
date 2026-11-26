import { IsInt, IsString } from 'class-validator';

/** `POST /reviews`. */
export class NewReviewDto {
  @IsString() bikeId: string;
  @IsInt() rating: number;
  @IsString() text: string;
}
