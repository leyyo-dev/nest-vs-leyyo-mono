import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateBellDto } from './dto/create-bell.dto.ts';
import { UpdateBellDto } from './dto/update-bell.dto.ts';
import { Bell } from './entities/bell.entity.ts';
import { BellsService } from './bells.service.ts';

/** The HTTP API of the bells: `/bells`. */
@Controller('bells')
export class BellsController {
  constructor(private readonly bellsService: BellsService) {}

  /** Adds a bell. */
  @Post()
  create(@Body() createBellDto: CreateBellDto): Bell {
    return this.bellsService.create(createBellDto);
  }

  /** Every bell. */
  @Get()
  findAll(): Bell[] {
    return this.bellsService.findAll();
  }

  /** One bell. */
  @Get(':id')
  findOne(@Param('id') id: string): Bell {
    return this.bellsService.findOne(id);
  }

  /** Changes the given fields of a bell. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBellDto: UpdateBellDto): Bell {
    return this.bellsService.update(id, updateBellDto);
  }

  /** Removes a bell. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.bellsService.remove(id);
  }
}
