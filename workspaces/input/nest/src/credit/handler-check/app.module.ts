import { Module } from '@nestjs/common';
import { CustomerStore } from '../../shop/customer-store.ts';
import { CustomersController } from './customers.controller.ts';

/** A check of the role in the handler, after `creditCents` joined the DTO. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore],
})
export class AppModule {}
