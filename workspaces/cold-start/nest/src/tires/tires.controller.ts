import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateTireDto } from './dto/create-tire.dto.ts';
import { UpdateTireDto } from './dto/update-tire.dto.ts';
import { Tire } from './entities/tire.entity.ts';
import { TiresService } from './tires.service.ts';

/** The HTTP API of the tires: `/tires`. */
@Controller('tires')
export class TiresController {
  constructor(private readonly tiresService: TiresService) {}

  /** Adds a tire. */
  @Post()
  create(@Body() createTireDto: CreateTireDto): Tire {
    return this.tiresService.create(createTireDto);
  }

  /** Every tire. */
  @Get()
  findAll(): Tire[] {
    return this.tiresService.findAll();
  }

  /** One tire. */
  @Get(':id')
  findOne(@Param('id') id: string): Tire {
    return this.tiresService.findOne(id);
  }

  /** Changes the given fields of a tire. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTireDto: UpdateTireDto): Tire {
    return this.tiresService.update(id, updateTireDto);
  }

  /** Removes a tire. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.tiresService.remove(id);
  }
}
