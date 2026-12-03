import { Module } from '@nestjs/common';
import { CustomerStore } from '../shop/customer-store.ts';
import { CustomersController } from './customers.controller.ts';

/** A check of the role in the handler. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore],
})
export class AppModule {}
