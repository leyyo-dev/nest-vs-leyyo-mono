import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validate } from './env.validation.ts';
import { ShopController } from './shop.controller.ts';

/** The shop with its environment checked by `class-validator`. */
@Module({
  imports: [ConfigModule.forRoot({ validate })],
  controllers: [ShopController],
})
export class AppModule {}
