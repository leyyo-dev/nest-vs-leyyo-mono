import type { Type as Constructor } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { BikeDto } from './bike.dto.ts';
import { CustomerDto } from './customer.dto.ts';
import { PaginationDto } from './pagination.dto.ts';

/** What the factory makes: a page class of one item type. */
interface Paginated<TItem> {
  items: TItem[];
  pagination: PaginationDto;
}

/**
 * The mixin factory: TypeScript erases `Page<T>`, so every item type gets a class of its own,
 * made with the item class as a value for `@Type`, `@ValidateNested` and `@ApiProperty`.
 */
export function PaginatedDto<TItem extends object>(
  ItemDto: Constructor<TItem>,
): Constructor<Paginated<TItem>> {
  class PaginatedDtoClass implements Paginated<TItem> {
    @ApiProperty({ type: [ItemDto] })
    @Expose()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ItemDto)
    items: TItem[];

    @ApiProperty({ type: PaginationDto })
    @Expose()
    @ValidateNested()
    @Type(() => PaginationDto)
    pagination: PaginationDto;
  }
  return PaginatedDtoClass;
}

/** A page of bikes: a named class, so the body's metadata and Swagger's schema have a name. */
export class BikePageDto extends PaginatedDto(BikeDto) {}

/** A page of customers. */
export class CustomerPageDto extends PaginatedDto(CustomerDto) {}
