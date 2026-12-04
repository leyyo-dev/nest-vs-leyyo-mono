import { Module } from '@nestjs/common';
import { BasketsController } from './baskets.controller.ts';
import { BasketsService } from './baskets.service.ts';

/** The baskets of the shop. */
@Module({
  controllers: [BasketsController],
  providers: [BasketsService],
})
export class BasketsModule {}
