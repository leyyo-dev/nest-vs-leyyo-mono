import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse } from '@nestjs/swagger';
import { ApiPageResponse } from './api-page-response.decorator.ts';
import { CustomerDto } from './customer.dto.ts';
import { CustomersService } from './customers.service.ts';
import { FilterCheckService } from './filter-check.service.ts';
import { FILTER_FIELD_NAMES, FILTER_FIELDS } from './filter-fields.ts';
import { FilterDto } from './filter.dto.ts';
import { ListFilterService } from './list-filter.service.ts';
import type { PageDto } from './page.dto.ts';
import { PageQueryDto } from './page-query.dto.ts';

const SEARCHED = FILTER_FIELD_NAMES.filter((name) => FILTER_FIELDS[name] === 'text');

/** The HTTP API of the customers: `/customers`. */
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly listFilter: ListFilterService,
    private readonly filterCheck: FilterCheckService,
  ) {}

  /** A page of the customers. */
  @Get()
  @ApiPageResponse(CustomerDto)
  @ApiBadRequestResponse()
  findAll(@Query() page: PageQueryDto): PageDto<CustomerDto> {
    return this.customersService.page(this.customersService.findAll(), page);
  }

  /** A page of the customers that match a filter. */
  @Post('filter')
  @HttpCode(200)
  @ApiPageResponse(CustomerDto)
  @ApiBadRequestResponse()
  filter(@Query() page: PageQueryDto, @Body() filter: FilterDto): PageDto<CustomerDto> {
    this.filterCheck.check(filter);
    const matched = this.listFilter.apply(this.customersService.findAll(), filter, SEARCHED);
    return this.customersService.page(matched, page);
  }
}
