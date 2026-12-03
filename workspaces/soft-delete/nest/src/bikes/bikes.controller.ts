import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Bike } from './bike.entity.ts';
import { BikesService } from './bikes.service.ts';
import { CreateBikeDto } from './create-bike.dto.ts';
import { UpdateBikeDto } from './update-bike.dto.ts';

/** The bikes over HTTP. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikes: BikesService) {}

  /** A new bike. */
  @Post()
  create(@Body() dto: CreateBikeDto): Promise<Bike> {
    return this.bikes.create(dto);
  }

  /** The bikes. */
  @Get()
  findAll(): Promise<Bike[]> {
    return this.bikes.findAll();
  }

  /** How many bikes there are. */
  @Get('count')
  count(): Promise<number> {
    return this.bikes.count();
  }

  /** The bikes under a price. */
  @Get('cheaper-than')
  cheaperThan(@Query('price', ParseIntPipe) price: number): Promise<Bike[]> {
    return this.bikes.cheaperThan(price);
  }

  /** The deleted bikes. */
  @Get('trash')
  trash(): Promise<Bike[]> {
    return this.bikes.trash();
  }

  /** One bike. */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Bike> {
    return this.bikes.findOne(id);
  }

  /** Changes the given fields of a bike. */
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBikeDto): Promise<Bike> {
    return this.bikes.update(id, dto);
  }

  /** Deletes a bike; it can be restored. */
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.remove(id);
  }

  /** Brings a deleted bike back. */
  @Post(':id/restore')
  restore(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.restore(id);
  }

  /** Deletes a bike for good. */
  @Delete(':id/purge')
  purge(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.purge(id);
  }
}
