import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateBrakeDto } from './dto/create-brake.dto.ts';
import { UpdateBrakeDto } from './dto/update-brake.dto.ts';
import { Brake } from './entities/brake.entity.ts';
import { BrakesService } from './brakes.service.ts';

/** The HTTP API of the brakes: `/brakes`. */
@Controller('brakes')
export class BrakesController {
  constructor(private readonly brakesService: BrakesService) {}

  /** Adds a brake. */
  @Post()
  create(@Body() createBrakeDto: CreateBrakeDto): Brake {
    return this.brakesService.create(createBrakeDto);
  }

  /** Every brake. */
  @Get()
  findAll(): Brake[] {
    return this.brakesService.findAll();
  }

  /** One brake. */
  @Get(':id')
  findOne(@Param('id') id: string): Brake {
    return this.brakesService.findOne(id);
  }

  /** Changes the given fields of a brake. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBrakeDto: UpdateBrakeDto): Brake {
    return this.brakesService.update(id, updateBrakeDto);
  }

  /** Removes a brake. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.brakesService.remove(id);
  }
}
