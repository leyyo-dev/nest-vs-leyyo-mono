import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { BikeDto } from '../bikes/bike.dto.ts';
import { UpdateBikeDto } from '../bikes/update-bike.dto.ts';
import { Bike } from './bike.entity.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes over HTTP: every write is unconditional. */
@Controller('saved/bikes')
export class BikesController {
  constructor(private readonly bikes: BikesService) {}

  /** A bike. */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Bike | null> {
    return this.bikes.findOne(id);
  }

  /** The whole bike as the client has it. */
  @Put(':id')
  replace(@Param('id', ParseIntPipe) id: number, @Body() dto: BikeDto): Promise<Bike> {
    return this.bikes.replace(id, dto);
  }

  /** The fields the client changed. */
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBikeDto): Promise<Bike | null> {
    return this.bikes.update(id, dto);
  }

  /** Sells one bike with a read and a save. */
  @Post(':id/sell')
  @HttpCode(200)
  sell(@Param('id', ParseIntPipe) id: number): Promise<Bike | null> {
    return this.bikes.sell(id);
  }

  /** Sells one bike in one statement. */
  @Post(':id/sell-atomic')
  @HttpCode(200)
  sellAtomic(@Param('id', ParseIntPipe) id: number): Promise<Bike | null> {
    return this.bikes.sellAtomic(id);
  }

  /** Deletes a bike. */
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.remove(id);
  }
}
