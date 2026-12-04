import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateBottleDto } from './dto/create-bottle.dto.ts';
import { UpdateBottleDto } from './dto/update-bottle.dto.ts';
import { Bottle } from './entities/bottle.entity.ts';
import { BottlesService } from './bottles.service.ts';

/** The HTTP API of the bottles: `/bottles`. */
@Controller('bottles')
export class BottlesController {
  constructor(private readonly bottlesService: BottlesService) {}

  /** Adds a bottle. */
  @Post()
  create(@Body() createBottleDto: CreateBottleDto): Bottle {
    return this.bottlesService.create(createBottleDto);
  }

  /** Every bottle. */
  @Get()
  findAll(): Bottle[] {
    return this.bottlesService.findAll();
  }

  /** One bottle. */
  @Get(':id')
  findOne(@Param('id') id: string): Bottle {
    return this.bottlesService.findOne(id);
  }

  /** Changes the given fields of a bottle. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBottleDto: UpdateBottleDto): Bottle {
    return this.bottlesService.update(id, updateBottleDto);
  }

  /** Removes a bottle. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.bottlesService.remove(id);
  }
}
