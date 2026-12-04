import { Module } from '@nestjs/common';
import { StemsController } from './stems.controller.ts';
import { StemsService } from './stems.service.ts';

/** The stems of the shop. */
@Module({
  controllers: [StemsController],
  providers: [StemsService],
})
export class StemsModule {}
