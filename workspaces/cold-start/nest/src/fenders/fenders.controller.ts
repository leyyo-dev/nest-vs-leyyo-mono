import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateFenderDto } from './dto/create-fender.dto.ts';
import { UpdateFenderDto } from './dto/update-fender.dto.ts';
import { Fender } from './entities/fender.entity.ts';
import { FendersService } from './fenders.service.ts';

/** The HTTP API of the fenders: `/fenders`. */
@Controller('fenders')
export class FendersController {
  constructor(private readonly fendersService: FendersService) {}

  /** Adds a fender. */
  @Post()
  create(@Body() createFenderDto: CreateFenderDto): Fender {
    return this.fendersService.create(createFenderDto);
  }

  /** Every fender. */
  @Get()
  findAll(): Fender[] {
    return this.fendersService.findAll();
  }

  /** One fender. */
  @Get(':id')
  findOne(@Param('id') id: string): Fender {
    return this.fendersService.findOne(id);
  }

  /** Changes the given fields of a fender. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateFenderDto: UpdateFenderDto): Fender {
    return this.fendersService.update(id, updateFenderDto);
  }

  /** Removes a fender. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.fendersService.remove(id);
  }
}
