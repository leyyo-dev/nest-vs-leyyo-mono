import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ShopModule } from '../shop/shop.module.ts';
import { PinoLevelController } from './pino-level.controller.ts';

/** The shop on nestjs-pino, the community logger the NestJS documentation points to. */
@Module({
  imports: [ShopModule, LoggerModule.forRoot({ pinoHttp: { level: 'debug', autoLogging: false } })],
  controllers: [PinoLevelController],
})
export class PinoAppModule {}
