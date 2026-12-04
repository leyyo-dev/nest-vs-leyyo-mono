import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateBatteryDto } from './dto/create-battery.dto.ts';
import { UpdateBatteryDto } from './dto/update-battery.dto.ts';
import { Battery } from './entities/battery.entity.ts';
import { BatteriesService } from './batteries.service.ts';

/** The HTTP API of the batteries: `/batteries`. */
@Controller('batteries')
export class BatteriesController {
  constructor(private readonly batteriesService: BatteriesService) {}

  /** Adds a battery. */
  @Post()
  create(@Body() createBatteryDto: CreateBatteryDto): Battery {
    return this.batteriesService.create(createBatteryDto);
  }

  /** Every battery. */
  @Get()
  findAll(): Battery[] {
    return this.batteriesService.findAll();
  }

  /** One battery. */
  @Get(':id')
  findOne(@Param('id') id: string): Battery {
    return this.batteriesService.findOne(id);
  }

  /** Changes the given fields of a battery. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBatteryDto: UpdateBatteryDto): Battery {
    return this.batteriesService.update(id, updateBatteryDto);
  }

  /** Removes a battery. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.batteriesService.remove(id);
  }
}
