import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { AboutController } from '../about.controller.ts';
import { BikesController } from './bikes.controller.ts';
import { HealthController } from './health.controller.ts';
import { PrismaService } from './prisma.service.ts';

/** The web shop on Prisma, as the Prisma recipe of the NestJS documentation sets it up. */
@Module({
  imports: [TerminusModule],
  controllers: [AboutController, BikesController, HealthController],
  providers: [PrismaService],
})
export class ShopModule {}
