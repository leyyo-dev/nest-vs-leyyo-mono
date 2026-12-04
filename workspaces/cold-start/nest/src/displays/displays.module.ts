import { Module } from '@nestjs/common';
import { DisplaysController } from './displays.controller.ts';
import { DisplaysService } from './displays.service.ts';

/** The displays of the shop. */
@Module({
  controllers: [DisplaysController],
  providers: [DisplaysService],
})
export class DisplaysModule {}
