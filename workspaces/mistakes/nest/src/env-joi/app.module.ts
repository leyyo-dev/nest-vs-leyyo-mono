import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { ShopController } from '../env/shop.controller.ts';

/** The shop with its environment checked by a Joi schema, the "Schema validation" of the docs. */
@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema: Joi.object({
        SHOP_CURRENCY: Joi.string().required(),
        SHOP_MAX_ITEMS: Joi.number().integer().min(1).default(20),
      }),
    }),
  ],
  controllers: [ShopController],
})
export class AppModule {}
