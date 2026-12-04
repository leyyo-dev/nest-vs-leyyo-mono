import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateRackDto } from './dto/create-rack.dto.ts';
import { UpdateRackDto } from './dto/update-rack.dto.ts';
import { Rack } from './entities/rack.entity.ts';
import { RacksService } from './racks.service.ts';

/** The HTTP API of the racks: `/racks`. */
@Controller('racks')
export class RacksController {
  constructor(private readonly racksService: RacksService) {}

  /** Adds a rack. */
  @Post()
  create(@Body() createRackDto: CreateRackDto): Rack {
    return this.racksService.create(createRackDto);
  }

  /** Every rack. */
  @Get()
  findAll(): Rack[] {
    return this.racksService.findAll();
  }

  /** One rack. */
  @Get(':id')
  findOne(@Param('id') id: string): Rack {
    return this.racksService.findOne(id);
  }

  /** Changes the given fields of a rack. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRackDto: UpdateRackDto): Rack {
    return this.racksService.update(id, updateRackDto);
  }

  /** Removes a rack. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.racksService.remove(id);
  }
}
