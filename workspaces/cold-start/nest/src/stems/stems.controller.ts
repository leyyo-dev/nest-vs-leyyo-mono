import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateStemDto } from './dto/create-stem.dto.ts';
import { UpdateStemDto } from './dto/update-stem.dto.ts';
import { Stem } from './entities/stem.entity.ts';
import { StemsService } from './stems.service.ts';

/** The HTTP API of the stems: `/stems`. */
@Controller('stems')
export class StemsController {
  constructor(private readonly stemsService: StemsService) {}

  /** Adds a stem. */
  @Post()
  create(@Body() createStemDto: CreateStemDto): Stem {
    return this.stemsService.create(createStemDto);
  }

  /** Every stem. */
  @Get()
  findAll(): Stem[] {
    return this.stemsService.findAll();
  }

  /** One stem. */
  @Get(':id')
  findOne(@Param('id') id: string): Stem {
    return this.stemsService.findOne(id);
  }

  /** Changes the given fields of a stem. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateStemDto: UpdateStemDto): Stem {
    return this.stemsService.update(id, updateStemDto);
  }

  /** Removes a stem. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.stemsService.remove(id);
  }
}
