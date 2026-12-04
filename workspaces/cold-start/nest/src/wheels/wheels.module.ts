import { Module } from '@nestjs/common';
import { WheelsController } from './wheels.controller.ts';
import { WheelsService } from './wheels.service.ts';

/** The wheels of the shop. */
@Module({
  controllers: [WheelsController],
  providers: [WheelsService],
})
export class WheelsModule {}
