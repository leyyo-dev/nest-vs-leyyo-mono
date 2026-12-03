import { Module } from '@nestjs/common';
import { CustomerStore } from '../shop/customer-store.ts';
import { CustomersController } from './customers.controller.ts';

/** The naive handler. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore],
})
export class AppModule {}
