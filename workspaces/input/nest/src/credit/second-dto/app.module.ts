import { Module } from '@nestjs/common';
import { CustomerStore } from '../../shop/customer-store.ts';
import { CustomersController } from './customers.controller.ts';
import { RolesGuard } from '../../second-dto/roles.guard.ts';

/** A second DTO and route for the admin, behind the roles guard, after `creditCents` joined a DTO. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore, RolesGuard],
})
export class AppModule {}
