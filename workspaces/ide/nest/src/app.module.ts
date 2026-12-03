import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BikesController } from './bikes.controller.ts';
import { BikesService } from './bikes.service.ts';
import { shopConfig } from './shop.config.ts';
import { StaticPriceList } from './static-price-list.ts';

/** The shop: one controller, one service by its class and one price list by a string token. */
@Module({
  imports: [ConfigModule.forRoot({ load: [shopConfig] })],
  controllers: [BikesController],
  providers: [BikesService, { provide: 'PRICE_LIST', useClass: StaticPriceList }],
})
export class AppModule {}
