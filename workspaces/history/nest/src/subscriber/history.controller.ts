import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BikeHistory } from './bike-history.entity.ts';

/** Who changed a bike, when, and what. */
@Controller('bikes')
export class HistoryController {
  constructor(
    @InjectRepository(BikeHistory)
    private readonly history: Repository<BikeHistory>,
  ) {}

  /** The history of a bike, oldest first. */
  @Get(':id/history')
  list(@Param('id', ParseIntPipe) id: number): Promise<BikeHistory[]> {
    return this.history.find({ where: { bikeId: id }, order: { id: 'ASC' } });
  }
}
