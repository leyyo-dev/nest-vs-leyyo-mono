import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { ShopController } from '../shop.controller.ts';

/** The five mistakes with the environment checked by a Joi schema. */
@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema: Joi.object({
        SHOP_CURRENCY: Joi.string().required(),
        SHOP_MAX_ITEMS: Joi.number().integer().min(1).required(),
        SHOP_STOCK_PORT: Joi.number().port().required(),
      }),
    }),
  ],
  controllers: [ShopController],
})
export class AppModule {}
