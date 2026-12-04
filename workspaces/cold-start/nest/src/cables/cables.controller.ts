import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateCableDto } from './dto/create-cable.dto.ts';
import { UpdateCableDto } from './dto/update-cable.dto.ts';
import { Cable } from './entities/cable.entity.ts';
import { CablesService } from './cables.service.ts';

/** The HTTP API of the cables: `/cables`. */
@Controller('cables')
export class CablesController {
  constructor(private readonly cablesService: CablesService) {}

  /** Adds a cable. */
  @Post()
  create(@Body() createCableDto: CreateCableDto): Cable {
    return this.cablesService.create(createCableDto);
  }

  /** Every cable. */
  @Get()
  findAll(): Cable[] {
    return this.cablesService.findAll();
  }

  /** One cable. */
  @Get(':id')
  findOne(@Param('id') id: string): Cable {
    return this.cablesService.findOne(id);
  }

  /** Changes the given fields of a cable. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCableDto: UpdateCableDto): Cable {
    return this.cablesService.update(id, updateCableDto);
  }

  /** Removes a cable. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.cablesService.remove(id);
  }
}
