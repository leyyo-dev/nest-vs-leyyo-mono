import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse } from '@nestjs/swagger';
import { BikesService } from './bikes.service.ts';
import { CreateBikeDto } from './dto/create-bike.dto.ts';
import { UpdateBikeDto } from './dto/update-bike.dto.ts';
import { Bike } from './entities/bike.entity.ts';

/** The HTTP API of the bikes: `/bikes`. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikesService: BikesService) {}

  /** Adds a bike. */
  @Post()
  @ApiCreatedResponse({ type: Bike })
  create(@Body() createBikeDto: CreateBikeDto): Bike {
    return this.bikesService.create(createBikeDto);
  }

  /** Every bike. */
  @Get()
  @ApiOkResponse({ type: [Bike] })
  findAll(): Bike[] {
    return this.bikesService.findAll();
  }

  /** One bike. */
  @Get(':id')
  @ApiOkResponse({ type: Bike })
  @ApiNotFoundResponse()
  findOne(@Param('id') id: string): Bike {
    return this.bikesService.findOne(id);
  }

  /** Changes the given fields of a bike. */
  @Patch(':id')
  @ApiOkResponse({ type: Bike })
  @ApiNotFoundResponse()
  update(@Param('id') id: string, @Body() updateBikeDto: UpdateBikeDto): Bike {
    return this.bikesService.update(id, updateBikeDto);
  }

  /** Removes a bike. */
  @Delete(':id')
  @ApiOkResponse()
  @ApiNotFoundResponse()
  remove(@Param('id') id: string): void {
    this.bikesService.remove(id);
  }
}
