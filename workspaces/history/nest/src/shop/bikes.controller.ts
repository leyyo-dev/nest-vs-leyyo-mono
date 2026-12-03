import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { BikeChangesDto } from './bike-changes.dto.ts';
import type { Bike } from './bike.entity.ts';
import { BikesService } from './bikes.service.ts';
import { NewBikeDto } from './new-bike.dto.ts';

/** The bikes of the shop; every route asks for a signed-in user. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikes: BikesService) {}

  /** A new bike. */
  @Post()
  add(@Body() dto: NewBikeDto): Promise<Bike> {
    return this.bikes.create(dto);
  }

  /** One bike, with the special columns of its row. */
  @Get(':id')
  one(@Param('id', ParseIntPipe) id: number): Promise<Bike> {
    return this.bikes.get(id);
  }

  /** Changes fields of a bike. */
  @Patch(':id')
  change(@Param('id', ParseIntPipe) id: number, @Body() dto: BikeChangesDto): Promise<Bike> {
    return this.bikes.change(id, dto);
  }

  /** Deletes a bike. */
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.remove(id);
  }
}
