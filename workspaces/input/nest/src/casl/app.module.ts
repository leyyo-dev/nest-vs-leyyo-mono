import { Module } from '@nestjs/common';
import { CustomerStore } from '../shop/customer-store.ts';
import { CaslAbilityFactory } from './casl-ability.factory.ts';
import { CustomersController } from './customers.controller.ts';

/** CASL, the community package of the documentation's authorization chapter. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore, CaslAbilityFactory],
})
export class AppModule {}
