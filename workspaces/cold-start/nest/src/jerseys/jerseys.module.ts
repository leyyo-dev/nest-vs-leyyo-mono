import { Module } from '@nestjs/common';
import { JerseysController } from './jerseys.controller.ts';
import { JerseysService } from './jerseys.service.ts';

/** The jerseys of the shop. */
@Module({
  controllers: [JerseysController],
  providers: [JerseysService],
})
export class JerseysModule {}
