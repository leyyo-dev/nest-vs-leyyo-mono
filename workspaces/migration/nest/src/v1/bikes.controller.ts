import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bike } from './bike.entity.ts';

/** The bikes over HTTP. */
@Controller('bikes')
export class BikesController {
  constructor(@InjectRepository(Bike) private readonly bikes: Repository<Bike>) {}

  /** Every bike, by id. */
  @Get()
  list(): Promise<Bike[]> {
    return this.bikes.find({ order: { id: 'ASC' } });
  }
}
