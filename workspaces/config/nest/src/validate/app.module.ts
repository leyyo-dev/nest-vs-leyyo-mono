import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ProbeController } from '../shop/probe.controller.ts';
import { shopConfig } from '../shop/shop.config.ts';
import { validate } from './env.validation.ts';

/** The shop with the `validate` function and class-validator, as the "Custom validate function" part of the docs. */
@Module({
  imports: [ConfigModule.forRoot({ load: [shopConfig], validate })],
  controllers: [ProbeController],
})
export class AppModule {}
