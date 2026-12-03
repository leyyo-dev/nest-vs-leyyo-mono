import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiPageResponse } from '../customers/api-page-response.decorator.ts';
import { CustomerDto } from '../customers/customer.dto.ts';
import { CustomersService } from '../customers/customers.service.ts';
import { ListFilterService } from '../customers/list-filter.service.ts';
import type { PageDto } from '../customers/page.dto.ts';
import { FilterDto } from './filter.dto.ts';

const SEARCHED = ['givenName', 'address.city', 'address.country', 'joinedAt'];

/**
 * The customers as first written: paging by the pipes of the "Pipes" chapter
 * (`DefaultValuePipe`, `ParseIntPipe`), a filter body whose names are any text, no check of an
 * operator against a field.
 */
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly listFilter: ListFilterService,
  ) {}

  /** A page of the customers. */
  @Get()
  @ApiPageResponse(CustomerDto)
  findAll(
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
  ): PageDto<CustomerDto> {
    return this.customersService.page(this.customersService.findAll(), { limit, offset });
  }

  /** A page of the customers that match a filter. */
  @Post('filter')
  @HttpCode(200)
  @ApiPageResponse(CustomerDto)
  filter(
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Body() filter: FilterDto,
  ): PageDto<CustomerDto> {
    const matched = this.listFilter.apply(this.customersService.findAll(), filter, SEARCHED);
    return this.customersService.page(matched, { limit, offset });
  }
}
