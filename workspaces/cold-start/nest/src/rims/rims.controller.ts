import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateRimDto } from './dto/create-rim.dto.ts';
import { UpdateRimDto } from './dto/update-rim.dto.ts';
import { Rim } from './entities/rim.entity.ts';
import { RimsService } from './rims.service.ts';

/** The HTTP API of the rims: `/rims`. */
@Controller('rims')
export class RimsController {
  constructor(private readonly rimsService: RimsService) {}

  /** Adds a rim. */
  @Post()
  create(@Body() createRimDto: CreateRimDto): Rim {
    return this.rimsService.create(createRimDto);
  }

  /** Every rim. */
  @Get()
  findAll(): Rim[] {
    return this.rimsService.findAll();
  }

  /** One rim. */
  @Get(':id')
  findOne(@Param('id') id: string): Rim {
    return this.rimsService.findOne(id);
  }

  /** Changes the given fields of a rim. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRimDto: UpdateRimDto): Rim {
    return this.rimsService.update(id, updateRimDto);
  }

  /** Removes a rim. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.rimsService.remove(id);
  }
}
