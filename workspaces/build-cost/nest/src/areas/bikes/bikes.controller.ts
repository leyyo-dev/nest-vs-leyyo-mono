import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { BikesService } from './bikes.service.js';
import { CreateBikeDto } from './dto/create-bike.dto.js';
import { UpdateBikeDto } from './dto/update-bike.dto.js';
import { Bike } from './entities/bike.entity.js';

/** The HTTP API of the bikes: `/bikes`. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikesService: BikesService) {}

  /** Adds a bike. */
  @Post()
  create(@Body() createBikeDto: CreateBikeDto): Bike {
    return this.bikesService.create(createBikeDto);
  }

  /** Every bike. */
  @Get()
  findAll(): Bike[] {
    return this.bikesService.findAll();
  }

  /** One bike. */
  @Get(':id')
  findOne(@Param('id') id: string): Bike {
    return this.bikesService.findOne(id);
  }

  /** Changes the given fields of a bike. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBikeDto: UpdateBikeDto): Bike {
    return this.bikesService.update(id, updateBikeDto);
  }

  /** Removes a bike. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.bikesService.remove(id);
  }
}
