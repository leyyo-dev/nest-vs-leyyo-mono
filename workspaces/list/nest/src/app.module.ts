import { Module } from '@nestjs/common';
import { CustomersController } from './customers/customers.controller.ts';
import { CustomersService } from './customers/customers.service.ts';
import { FilterCheckService } from './customers/filter-check.service.ts';
import { ListFilterService } from './customers/list-filter.service.ts';

/** The customer list of the shop. */
@Module({
  controllers: [CustomersController],
  providers: [CustomersService, ListFilterService, FilterCheckService],
})
export class AppModule {}
