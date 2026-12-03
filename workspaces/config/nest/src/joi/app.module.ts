import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { ProbeController } from '../shop/probe.controller.ts';
import { shopConfig } from '../shop/shop.config.ts';

/** The shop with a Joi `validationSchema`, as the "Schema validation" part of the docs. */
@Module({
  imports: [
    ConfigModule.forRoot({
      load: [shopConfig],
      validationSchema: Joi.object({
        SHOP_PORT: Joi.number().port().default(7262),
        SHOP_IS_PREVIEW: Joi.boolean().default(false),
        SHOP_PAGE_SIZE: Joi.number().integer().default(20),
        SHOP_CURRENCY: Joi.string().valid('EUR', 'TRY').default('EUR'),
        SHOP_SUPPLIER_URL: Joi.string().uri().required(),
        SHOP_CACHE_TTL_MS: Joi.number().integer().default(60_000),
        SHOP_DB_PASSWORD: Joi.string().required(),
        SHOP_SUPPLIER_KEY: Joi.string().pattern(/-key$/).required(),
      }),
    }),
  ],
  controllers: [ProbeController],
})
export class AppModule {}
