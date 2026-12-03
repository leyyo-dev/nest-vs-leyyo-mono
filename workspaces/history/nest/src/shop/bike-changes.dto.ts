import { IsEmail, IsInt, IsOptional, IsString } from 'class-validator';

/** `PATCH /bikes/:id`: the fields of a bike that change. */
export class BikeChangesDto {
  @IsOptional()
  @IsString()
  model?: string;

  @IsOptional()
  @IsInt()
  price?: number;

  @IsOptional()
  @IsString()
  frameNo?: string;

  @IsOptional()
  @IsEmail()
  ownerEmail?: string;
}
