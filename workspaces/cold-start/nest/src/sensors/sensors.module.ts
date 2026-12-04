import { Module } from '@nestjs/common';
import { SensorsController } from './sensors.controller.ts';
import { SensorsService } from './sensors.service.ts';

/** The sensors of the shop. */
@Module({
  controllers: [SensorsController],
  providers: [SensorsService],
})
export class SensorsModule {}
