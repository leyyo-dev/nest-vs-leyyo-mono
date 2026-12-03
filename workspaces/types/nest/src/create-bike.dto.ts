import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** `POST /listings`: a used bike a customer offers, as a class with a rule per field. */
export class CreateBikeDto {
  @ApiProperty({ format: 'email' }) @IsEmail() email: string;
  @ApiProperty({ maxLength: 80 }) @IsString() @IsNotEmpty() @MaxLength(80) name: string;
  @ApiProperty({ minimum: 1, maximum: 30 }) @IsInt() @Min(1) @Max(30) gears: number;
  @ApiProperty({ minimum: 0 }) @IsInt() @Min(0) priceCents: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isElectric?: boolean;
}
