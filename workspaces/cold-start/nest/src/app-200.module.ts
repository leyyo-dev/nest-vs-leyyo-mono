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
import { BellsModule } from './bells/bells.module.ts';
import { PumpsModule } from './pumps/pumps.module.ts';
import { RacksModule } from './racks/racks.module.ts';
import { TrailersModule } from './trailers/trailers.module.ts';
import { GlovesModule } from './gloves/gloves.module.ts';
import { JerseysModule } from './jerseys/jerseys.module.ts';
import { BottlesModule } from './bottles/bottles.module.ts';
import { MirrorsModule } from './mirrors/mirrors.module.ts';
import { FendersModule } from './fenders/fenders.module.ts';
import { GripsModule } from './grips/grips.module.ts';
import { WheelsModule } from './wheels/wheels.module.ts';
import { FramesModule } from './frames/frames.module.ts';
import { ForksModule } from './forks/forks.module.ts';
import { StemsModule } from './stems/stems.module.ts';
import { CranksModule } from './cranks/cranks.module.ts';
import { CassettesModule } from './cassettes/cassettes.module.ts';
import { CablesModule } from './cables/cables.module.ts';
import { TubesModule } from './tubes/tubes.module.ts';
import { RimsModule } from './rims/rims.module.ts';
import { SpokesModule } from './spokes/spokes.module.ts';
import { HubsModule } from './hubs/hubs.module.ts';
import { ShiftersModule } from './shifters/shifters.module.ts';
import { KickstandsModule } from './kickstands/kickstands.module.ts';
import { PanniersModule } from './panniers/panniers.module.ts';
import { SensorsModule } from './sensors/sensors.module.ts';
import { BatteriesModule } from './batteries/batteries.module.ts';
import { ChargersModule } from './chargers/chargers.module.ts';
import { MotorsModule } from './motors/motors.module.ts';
import { DisplaysModule } from './displays/displays.module.ts';
import { ToolsModule } from './tools/tools.module.ts';

/** The 200-route application: one module per resource (the list is written by commands/generate.cjs). */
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
    BellsModule,
    PumpsModule,
    RacksModule,
    TrailersModule,
    GlovesModule,
    JerseysModule,
    BottlesModule,
    MirrorsModule,
    FendersModule,
    GripsModule,
    WheelsModule,
    FramesModule,
    ForksModule,
    StemsModule,
    CranksModule,
    CassettesModule,
    CablesModule,
    TubesModule,
    RimsModule,
    SpokesModule,
    HubsModule,
    ShiftersModule,
    KickstandsModule,
    PanniersModule,
    SensorsModule,
    BatteriesModule,
    ChargersModule,
    MotorsModule,
    DisplaysModule,
    ToolsModule,
  ],
  controllers: [PingController],
})
export class App200Module {}
