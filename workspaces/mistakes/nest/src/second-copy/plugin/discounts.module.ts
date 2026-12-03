import { Module } from '@nestjs/common';
import { DiscountsController } from './discounts.controller.ts';

/** The module of the plugin. */
@Module({
  controllers: [DiscountsController],
})
export class DiscountsModule {}
