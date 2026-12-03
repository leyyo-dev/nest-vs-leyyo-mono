import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PartDto } from './part.dto.ts';

/**
 * `POST /limited/orders`: the same order with the size decorators class-validator has. There is
 * one for the items of an array and for the length of a text; none for the depth of an object or
 * the number of its keys.
 */
export class LimitedOrderDto {
  @IsString() @MaxLength(40) bikeId: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];
  @IsOptional() @IsObject() options?: Record<string, unknown>;
  @IsOptional()
  @ValidateNested()
  @Type(() => PartDto)
  part?: PartDto;
}
