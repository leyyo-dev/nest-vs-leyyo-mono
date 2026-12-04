import { Module } from '@nestjs/common';
import { ShiftersController } from './shifters.controller.ts';
import { ShiftersService } from './shifters.service.ts';

/** The shifters of the shop. */
@Module({
  controllers: [ShiftersController],
  providers: [ShiftersService],
})
export class ShiftersModule {}
