import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreatePedalDto } from './dto/create-pedal.dto.ts';
import { UpdatePedalDto } from './dto/update-pedal.dto.ts';
import { Pedal } from './entities/pedal.entity.ts';
import { PedalsService } from './pedals.service.ts';

/** The HTTP API of the pedals: `/pedals`. */
@Controller('pedals')
export class PedalsController {
  constructor(private readonly pedalsService: PedalsService) {}

  /** Adds a pedal. */
  @Post()
  create(@Body() createPedalDto: CreatePedalDto): Pedal {
    return this.pedalsService.create(createPedalDto);
  }

  /** Every pedal. */
  @Get()
  findAll(): Pedal[] {
    return this.pedalsService.findAll();
  }

  /** One pedal. */
  @Get(':id')
  findOne(@Param('id') id: string): Pedal {
    return this.pedalsService.findOne(id);
  }

  /** Changes the given fields of a pedal. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePedalDto: UpdatePedalDto): Pedal {
    return this.pedalsService.update(id, updatePedalDto);
  }

  /** Removes a pedal. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.pedalsService.remove(id);
  }
}
