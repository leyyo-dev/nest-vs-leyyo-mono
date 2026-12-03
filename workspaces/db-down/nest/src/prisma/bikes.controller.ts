import { Controller, Get } from '@nestjs/common';
import type { Bike } from './dist/client.ts';
import { PrismaService } from './prisma.service.ts';

/** The bikes over HTTP, read through Prisma. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly prisma: PrismaService) {}

  /** Every bike. */
  @Get()
  findAll(): Promise<Bike[]> {
    return this.prisma.bike.findMany({ orderBy: { id: 'asc' } });
  }
}
