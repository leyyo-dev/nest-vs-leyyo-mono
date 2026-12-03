import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  Put,
  Query,
} from '@nestjs/common';
import { VersionedBikeDto } from '../bikes/versioned-bike.dto.ts';
import { VersionedBike } from '../versioned/versioned-bike.entity.ts';
import { CheckedBikesService } from './checked-bikes.service.ts';

/** The bikes with the optimistic check of the service. */
@Controller('checked/bikes')
export class CheckedBikesController {
  constructor(private readonly bikes: CheckedBikesService) {}

  /** The whole bike and the version the client read. */
  @Put(':id')
  replace(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersionedBikeDto,
  ): Promise<VersionedBike | null> {
    return this.bikes.replace(id, dto);
  }

  /** Deletes a bike at the version the client read. */
  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Query('version', ParseIntPipe) version: number,
  ): Promise<void> {
    return this.bikes.remove(id, version);
  }
}
