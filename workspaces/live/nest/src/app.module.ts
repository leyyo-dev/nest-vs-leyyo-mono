import { Module } from '@nestjs/common';
import { LogLevelsController } from './logs/log-levels.controller.ts';
import { ShopModule } from './shop/shop.module.ts';

/** The shop with the logger of NestJS and the route that sets its levels. */
@Module({ imports: [ShopModule], controllers: [LogLevelsController] })
export class AppModule {}
