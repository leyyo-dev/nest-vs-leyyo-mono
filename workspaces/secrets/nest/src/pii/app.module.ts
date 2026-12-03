import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.ts';

/** The shop with the default logger and the default exception filter. */
@Module({
  controllers: [CustomersController],
})
export class AppModule {}
