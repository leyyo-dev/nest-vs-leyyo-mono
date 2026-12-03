import { Dto, Field, Fqn } from '@leyyo/core';
import { FQN } from './namespace.ts';
import { PaginationDto } from './pagination.dto.ts';

/** A cut of a list of any item type: the type parameter is declared once, a use names its argument. */
@Dto({ params: ['T'] })
@Fqn(FQN.of('Page'))
export class PageDto<T> {
  @Field('T[]')
  items!: T[];
  @Field(PaginationDto)
  pagination!: PaginationDto;
}
