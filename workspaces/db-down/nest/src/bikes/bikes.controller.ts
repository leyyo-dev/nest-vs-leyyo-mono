import { Controller, Get } from '@nestjs/common';
import { Bike } from './bike.entity.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes over HTTP: the routes that need the database. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikes: BikesService) {}

  /** Every bike. */
  @Get()
  findAll(): Promise<Bike[]> {
    return this.bikes.findAll();
  }

  /** The number of bikes, two seconds later. */
  @Get('count')
  count(): Promise<number> {
    return this.bikes.countSlowly();
  }
}
