import { Module } from '@nestjs/common';
import { CustomerStore } from '../../shop/customer-store.ts';
import { CaslAbilityFactory } from '../../casl/casl-ability.factory.ts';
import { CustomersController } from './customers.controller.ts';

/** CASL as in the `casl` variant, after `creditCents` joined the DTO. */
@Module({
  controllers: [CustomersController],
  providers: [CustomerStore, CaslAbilityFactory],
})
export class AppModule {}
