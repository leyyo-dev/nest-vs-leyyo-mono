import { Module } from '@nestjs/common';
import { MotorsController } from './motors.controller.ts';
import { MotorsService } from './motors.service.ts';

/** The motors of the shop. */
@Module({
  controllers: [MotorsController],
  providers: [MotorsService],
})
export class MotorsModule {}
