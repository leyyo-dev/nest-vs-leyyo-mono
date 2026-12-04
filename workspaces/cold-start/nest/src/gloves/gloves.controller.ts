import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateGloveDto } from './dto/create-glove.dto.ts';
import { UpdateGloveDto } from './dto/update-glove.dto.ts';
import { Glove } from './entities/glove.entity.ts';
import { GlovesService } from './gloves.service.ts';

/** The HTTP API of the gloves: `/gloves`. */
@Controller('gloves')
export class GlovesController {
  constructor(private readonly glovesService: GlovesService) {}

  /** Adds a glove. */
  @Post()
  create(@Body() createGloveDto: CreateGloveDto): Glove {
    return this.glovesService.create(createGloveDto);
  }

  /** Every glove. */
  @Get()
  findAll(): Glove[] {
    return this.glovesService.findAll();
  }

  /** One glove. */
  @Get(':id')
  findOne(@Param('id') id: string): Glove {
    return this.glovesService.findOne(id);
  }

  /** Changes the given fields of a glove. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateGloveDto: UpdateGloveDto): Glove {
    return this.glovesService.update(id, updateGloveDto);
  }

  /** Removes a glove. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.glovesService.remove(id);
  }
}
