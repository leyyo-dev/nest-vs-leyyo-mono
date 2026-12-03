import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller.ts';
import { CustomersService } from './customers.service.ts';
import { PrismaService } from './prisma.service.ts';

/** The web shop on Prisma, as the Prisma recipe of the NestJS documentation sets it up. */
@Module({
  controllers: [CustomersController],
  providers: [CustomersService, PrismaService],
})
export class ShopModule {}
