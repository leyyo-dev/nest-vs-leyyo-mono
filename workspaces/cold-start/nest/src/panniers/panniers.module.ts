import { Module } from '@nestjs/common';
import { PanniersController } from './panniers.controller.ts';
import { PanniersService } from './panniers.service.ts';

/** The panniers of the shop. */
@Module({
  controllers: [PanniersController],
  providers: [PanniersService],
})
export class PanniersModule {}
