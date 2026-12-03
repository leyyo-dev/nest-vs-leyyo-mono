import { DiscoveryModule } from '@golevelup/nestjs-discovery';
import { Module } from '@nestjs/common';
import { DecoratorIndex } from '../lookup/decorator-index.service.ts';
import { DecoratorsController } from '../lookup/decorators.controller.ts';
import { ShopModule } from '../shop/shop.module.ts';
import { GolevelupDecoratorIndex } from './golevelup-decorator-index.service.ts';

/** The shop with the lookups of `@golevelup/nestjs-discovery` behind the same routes. */
@Module({
  imports: [ShopModule, DiscoveryModule],
  controllers: [DecoratorsController],
  providers: [{ provide: DecoratorIndex, useClass: GolevelupDecoratorIndex }],
})
export class AppModule {}
