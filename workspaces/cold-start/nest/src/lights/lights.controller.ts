import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateLightDto } from './dto/create-light.dto.ts';
import { UpdateLightDto } from './dto/update-light.dto.ts';
import { Light } from './entities/light.entity.ts';
import { LightsService } from './lights.service.ts';

/** The HTTP API of the lights: `/lights`. */
@Controller('lights')
export class LightsController {
  constructor(private readonly lightsService: LightsService) {}

  /** Adds a light. */
  @Post()
  create(@Body() createLightDto: CreateLightDto): Light {
    return this.lightsService.create(createLightDto);
  }

  /** Every light. */
  @Get()
  findAll(): Light[] {
    return this.lightsService.findAll();
  }

  /** One light. */
  @Get(':id')
  findOne(@Param('id') id: string): Light {
    return this.lightsService.findOne(id);
  }

  /** Changes the given fields of a light. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateLightDto: UpdateLightDto): Light {
    return this.lightsService.update(id, updateLightDto);
  }

  /** Removes a light. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.lightsService.remove(id);
  }
}
