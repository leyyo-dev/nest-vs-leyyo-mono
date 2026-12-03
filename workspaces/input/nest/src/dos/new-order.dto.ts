import { Type } from 'class-transformer';
import { IsArray, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';
import { PartDto } from './part.dto.ts';

/**
 * `POST /orders`: a bike, tags for the workshop, free options of the customer and a part to fit.
 */
export class NewOrderDto {
  @IsString() bikeId: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsObject() options?: Record<string, unknown>;
  @IsOptional()
  @ValidateNested()
  @Type(() => PartDto)
  part?: PartDto;
}
