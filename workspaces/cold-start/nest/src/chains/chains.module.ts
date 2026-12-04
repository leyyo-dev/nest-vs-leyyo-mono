import { Module } from '@nestjs/common';
import { ChainsController } from './chains.controller.ts';
import { ChainsService } from './chains.service.ts';

/** The chains of the shop. */
@Module({
  controllers: [ChainsController],
  providers: [ChainsService],
})
export class ChainsModule {}
