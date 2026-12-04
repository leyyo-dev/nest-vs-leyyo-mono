import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateHelmetDto } from './dto/create-helmet.dto.ts';
import { UpdateHelmetDto } from './dto/update-helmet.dto.ts';
import { Helmet } from './entities/helmet.entity.ts';
import { HelmetsService } from './helmets.service.ts';

/** The HTTP API of the helmets: `/helmets`. */
@Controller('helmets')
export class HelmetsController {
  constructor(private readonly helmetsService: HelmetsService) {}

  /** Adds a helmet. */
  @Post()
  create(@Body() createHelmetDto: CreateHelmetDto): Helmet {
    return this.helmetsService.create(createHelmetDto);
  }

  /** Every helmet. */
  @Get()
  findAll(): Helmet[] {
    return this.helmetsService.findAll();
  }

  /** One helmet. */
  @Get(':id')
  findOne(@Param('id') id: string): Helmet {
    return this.helmetsService.findOne(id);
  }

  /** Changes the given fields of a helmet. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateHelmetDto: UpdateHelmetDto): Helmet {
    return this.helmetsService.update(id, updateHelmetDto);
  }

  /** Removes a helmet. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.helmetsService.remove(id);
  }
}
