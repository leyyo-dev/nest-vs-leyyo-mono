import { IsInt, IsString, Length, Max, Min } from 'class-validator';

/** `POST /bikes`: a bike to put on the shelf. */
export class NewBikeDto {
  @IsString()
  @Length(1, 60)
  name: string;
  @IsString()
  @Length(1, 20)
  category: string;
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  priceCents: number;
}
