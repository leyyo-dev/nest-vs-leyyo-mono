import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateSaddleDto } from './dto/create-saddle.dto.ts';
import { UpdateSaddleDto } from './dto/update-saddle.dto.ts';
import { Saddle } from './entities/saddle.entity.ts';
import { SaddlesService } from './saddles.service.ts';

/** The HTTP API of the saddles: `/saddles`. */
@Controller('saddles')
export class SaddlesController {
  constructor(private readonly saddlesService: SaddlesService) {}

  /** Adds a saddle. */
  @Post()
  create(@Body() createSaddleDto: CreateSaddleDto): Saddle {
    return this.saddlesService.create(createSaddleDto);
  }

  /** Every saddle. */
  @Get()
  findAll(): Saddle[] {
    return this.saddlesService.findAll();
  }

  /** One saddle. */
  @Get(':id')
  findOne(@Param('id') id: string): Saddle {
    return this.saddlesService.findOne(id);
  }

  /** Changes the given fields of a saddle. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSaddleDto: UpdateSaddleDto): Saddle {
    return this.saddlesService.update(id, updateSaddleDto);
  }

  /** Removes a saddle. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.saddlesService.remove(id);
  }
}
