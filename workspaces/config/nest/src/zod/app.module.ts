import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ProbeController } from '../shop/probe.controller.ts';
import { shopConfig } from '../shop/shop.config.ts';
import { envSchema, type Env } from './env.schema.ts';

/** The shop with a zod schema in the `validate` option of `ConfigModule`. */
@Module({
  imports: [
    ConfigModule.forRoot({
      load: [shopConfig],
      validate: (config): Env => envSchema.parse(config),
    }),
  ],
  controllers: [ProbeController],
})
export class AppModule {}
