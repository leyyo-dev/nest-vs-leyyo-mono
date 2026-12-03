import { Module } from '@nestjs/common';
import { ShopModule } from '../shop/shop.module.ts';
import { ContextLevelsController } from './context-levels.controller.ts';

/** The shop with the hand-written logger that keeps a level per context. */
@Module({ imports: [ShopModule], controllers: [ContextLevelsController] })
export class PerContextAppModule {}
