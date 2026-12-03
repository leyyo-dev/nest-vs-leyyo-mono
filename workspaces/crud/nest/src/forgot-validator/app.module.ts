import { Module } from '@nestjs/common';
import { BikesModule } from './bikes/bikes.module.ts';

/** The bike service. */
@Module({ imports: [BikesModule] })
export class AppModule {}
