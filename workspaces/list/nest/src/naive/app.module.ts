import { Module } from '@nestjs/common';
import { CustomersService } from '../customers/customers.service.ts';
import { ListFilterService } from '../customers/list-filter.service.ts';
import { CustomersController } from './customers.controller.ts';

/** The customer list of the shop, as first written. */
@Module({
  controllers: [CustomersController],
  providers: [CustomersService, ListFilterService],
})
export class AppModule {}
