import { Module } from '@nestjs/common';
import { BatteriesController } from './batteries.controller.ts';
import { BatteriesService } from './batteries.service.ts';

/** The batteries of the shop. */
@Module({
  controllers: [BatteriesController],
  providers: [BatteriesService],
})
export class BatteriesModule {}
