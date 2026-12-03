import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ProbeController } from '../shop/probe.controller.ts';
import { shopConfig } from '../shop/shop.config.ts';

/** The shop with `ConfigModule.forRoot()` and nothing that checks the environment: the first form of the docs. */
@Module({
  imports: [ConfigModule.forRoot({ load: [shopConfig] })],
  controllers: [ProbeController],
})
export class AppModule {}
