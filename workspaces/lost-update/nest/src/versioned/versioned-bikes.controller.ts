import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { VersionedBikeDto } from '../bikes/versioned-bike.dto.ts';
import { VersionedBike } from './versioned-bike.entity.ts';
import { VersionedBikesService } from './versioned-bikes.service.ts';

/** The bikes of the entity with `@VersionColumn`. */
@Controller('versioned/bikes')
export class VersionedBikesController {
  constructor(private readonly bikes: VersionedBikesService) {}

  /** A bike with its version. */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<VersionedBike | null> {
    return this.bikes.findOne(id);
  }

  /** The whole bike and the version the client read, through `save`. */
  @Put(':id')
  save(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersionedBikeDto,
  ): Promise<VersionedBike> {
    return this.bikes.save(id, dto);
  }

  /** The same through `update()`. */
  @Put(':id/by-update')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersionedBikeDto,
  ): Promise<VersionedBike | null> {
    return this.bikes.update(id, dto);
  }

  /** The same through a read with `lock: { mode: 'optimistic', version }` and a save. */
  @Put(':id/by-lock')
  saveAtVersion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersionedBikeDto,
  ): Promise<VersionedBike> {
    return this.bikes.saveAtVersion(id, dto);
  }

  /** Sells one bike with a read and a save. */
  @Post(':id/sell')
  @HttpCode(200)
  sell(@Param('id', ParseIntPipe) id: number): Promise<VersionedBike | null> {
    return this.bikes.sell(id);
  }
}
