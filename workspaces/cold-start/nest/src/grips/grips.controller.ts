import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateGripDto } from './dto/create-grip.dto.ts';
import { UpdateGripDto } from './dto/update-grip.dto.ts';
import { Grip } from './entities/grip.entity.ts';
import { GripsService } from './grips.service.ts';

/** The HTTP API of the grips: `/grips`. */
@Controller('grips')
export class GripsController {
  constructor(private readonly gripsService: GripsService) {}

  /** Adds a grip. */
  @Post()
  create(@Body() createGripDto: CreateGripDto): Grip {
    return this.gripsService.create(createGripDto);
  }

  /** Every grip. */
  @Get()
  findAll(): Grip[] {
    return this.gripsService.findAll();
  }

  /** One grip. */
  @Get(':id')
  findOne(@Param('id') id: string): Grip {
    return this.gripsService.findOne(id);
  }

  /** Changes the given fields of a grip. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateGripDto: UpdateGripDto): Grip {
    return this.gripsService.update(id, updateGripDto);
  }

  /** Removes a grip. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.gripsService.remove(id);
  }
}
