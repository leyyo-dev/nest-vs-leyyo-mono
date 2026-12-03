import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { ProbeController } from '../shop/probe.controller.ts';
import { shopConfig } from '../shop/shop.config.ts';
import './price-list.ts';

/** The shop of the Joi row with a module that read `process.env` when it was imported. */
@Module({
  imports: [
    ConfigModule.forRoot({
      load: [shopConfig],
      validationSchema: Joi.object({ SHOP_PAGE_SIZE: Joi.number().integer().required() }),
    }),
  ],
  controllers: [ProbeController],
})
export class AppModule {}
