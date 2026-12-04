import { Module } from '@nestjs/common';
import { RimsController } from './rims.controller.ts';
import { RimsService } from './rims.service.ts';

/** The rims of the shop. */
@Module({
  controllers: [RimsController],
  providers: [RimsService],
})
export class RimsModule {}
