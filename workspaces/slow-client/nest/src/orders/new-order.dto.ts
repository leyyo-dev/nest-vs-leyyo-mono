import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** `POST /orders`: a part and how many of it. */
export class NewOrderDto {
  @IsString()
  sku: string;

  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;

  @IsOptional()
  @IsString()
  note?: string;
}
