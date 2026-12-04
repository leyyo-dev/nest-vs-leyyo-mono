import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateSpokeDto } from './dto/create-spoke.dto.ts';
import { UpdateSpokeDto } from './dto/update-spoke.dto.ts';
import { Spoke } from './entities/spoke.entity.ts';
import { SpokesService } from './spokes.service.ts';

/** The HTTP API of the spokes: `/spokes`. */
@Controller('spokes')
export class SpokesController {
  constructor(private readonly spokesService: SpokesService) {}

  /** Adds a spoke. */
  @Post()
  create(@Body() createSpokeDto: CreateSpokeDto): Spoke {
    return this.spokesService.create(createSpokeDto);
  }

  /** Every spoke. */
  @Get()
  findAll(): Spoke[] {
    return this.spokesService.findAll();
  }

  /** One spoke. */
  @Get(':id')
  findOne(@Param('id') id: string): Spoke {
    return this.spokesService.findOne(id);
  }

  /** Changes the given fields of a spoke. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSpokeDto: UpdateSpokeDto): Spoke {
    return this.spokesService.update(id, updateSpokeDto);
  }

  /** Removes a spoke. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.spokesService.remove(id);
  }
}
