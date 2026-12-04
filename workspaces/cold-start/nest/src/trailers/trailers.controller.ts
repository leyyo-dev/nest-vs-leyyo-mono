import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateTrailerDto } from './dto/create-trailer.dto.ts';
import { UpdateTrailerDto } from './dto/update-trailer.dto.ts';
import { Trailer } from './entities/trailer.entity.ts';
import { TrailersService } from './trailers.service.ts';

/** The HTTP API of the trailers: `/trailers`. */
@Controller('trailers')
export class TrailersController {
  constructor(private readonly trailersService: TrailersService) {}

  /** Adds a trailer. */
  @Post()
  create(@Body() createTrailerDto: CreateTrailerDto): Trailer {
    return this.trailersService.create(createTrailerDto);
  }

  /** Every trailer. */
  @Get()
  findAll(): Trailer[] {
    return this.trailersService.findAll();
  }

  /** One trailer. */
  @Get(':id')
  findOne(@Param('id') id: string): Trailer {
    return this.trailersService.findOne(id);
  }

  /** Changes the given fields of a trailer. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTrailerDto: UpdateTrailerDto): Trailer {
    return this.trailersService.update(id, updateTrailerDto);
  }

  /** Removes a trailer. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.trailersService.remove(id);
  }
}
