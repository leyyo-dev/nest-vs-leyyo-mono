import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreatePumpDto } from './dto/create-pump.dto.ts';
import { UpdatePumpDto } from './dto/update-pump.dto.ts';
import { Pump } from './entities/pump.entity.ts';
import { PumpsService } from './pumps.service.ts';

/** The HTTP API of the pumps: `/pumps`. */
@Controller('pumps')
export class PumpsController {
  constructor(private readonly pumpsService: PumpsService) {}

  /** Adds a pump. */
  @Post()
  create(@Body() createPumpDto: CreatePumpDto): Pump {
    return this.pumpsService.create(createPumpDto);
  }

  /** Every pump. */
  @Get()
  findAll(): Pump[] {
    return this.pumpsService.findAll();
  }

  /** One pump. */
  @Get(':id')
  findOne(@Param('id') id: string): Pump {
    return this.pumpsService.findOne(id);
  }

  /** Changes the given fields of a pump. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePumpDto: UpdatePumpDto): Pump {
    return this.pumpsService.update(id, updatePumpDto);
  }

  /** Removes a pump. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.pumpsService.remove(id);
  }
}
