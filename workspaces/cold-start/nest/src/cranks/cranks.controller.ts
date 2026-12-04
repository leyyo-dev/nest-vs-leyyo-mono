import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateCrankDto } from './dto/create-crank.dto.ts';
import { UpdateCrankDto } from './dto/update-crank.dto.ts';
import { Crank } from './entities/crank.entity.ts';
import { CranksService } from './cranks.service.ts';

/** The HTTP API of the cranks: `/cranks`. */
@Controller('cranks')
export class CranksController {
  constructor(private readonly cranksService: CranksService) {}

  /** Adds a crank. */
  @Post()
  create(@Body() createCrankDto: CreateCrankDto): Crank {
    return this.cranksService.create(createCrankDto);
  }

  /** Every crank. */
  @Get()
  findAll(): Crank[] {
    return this.cranksService.findAll();
  }

  /** One crank. */
  @Get(':id')
  findOne(@Param('id') id: string): Crank {
    return this.cranksService.findOne(id);
  }

  /** Changes the given fields of a crank. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCrankDto: UpdateCrankDto): Crank {
    return this.cranksService.update(id, updateCrankDto);
  }

  /** Removes a crank. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.cranksService.remove(id);
  }
}
