import { Module } from '@nestjs/common';
import { PingController } from './ping.controller.ts';
import { BikesModule } from './bikes/bikes.module.ts';
import { HelmetsModule } from './helmets/helmets.module.ts';
import { LocksModule } from './locks/locks.module.ts';
import { LightsModule } from './lights/lights.module.ts';
import { TiresModule } from './tires/tires.module.ts';
import { SaddlesModule } from './saddles/saddles.module.ts';
import { PedalsModule } from './pedals/pedals.module.ts';
import { ChainsModule } from './chains/chains.module.ts';
import { BrakesModule } from './brakes/brakes.module.ts';
import { BasketsModule } from './baskets/baskets.module.ts';

/** The 50-route application: one module per resource (the list is written by commands/generate.cjs). */
@Module({
  imports: [
    BikesModule,
    HelmetsModule,
    LocksModule,
    LightsModule,
    TiresModule,
    SaddlesModule,
    PedalsModule,
    ChainsModule,
    BrakesModule,
    BasketsModule,
  ],
  controllers: [PingController],
})
export class App50Module {}
