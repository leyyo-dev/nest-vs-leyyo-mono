import { Module } from '@nestjs/common';
import { CablesController } from './cables.controller.ts';
import { CablesService } from './cables.service.ts';

/** The cables of the shop. */
@Module({
  controllers: [CablesController],
  providers: [CablesService],
})
export class CablesModule {}
