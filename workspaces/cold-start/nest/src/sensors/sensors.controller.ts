import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateSensorDto } from './dto/create-sensor.dto.ts';
import { UpdateSensorDto } from './dto/update-sensor.dto.ts';
import { Sensor } from './entities/sensor.entity.ts';
import { SensorsService } from './sensors.service.ts';

/** The HTTP API of the sensors: `/sensors`. */
@Controller('sensors')
export class SensorsController {
  constructor(private readonly sensorsService: SensorsService) {}

  /** Adds a sensor. */
  @Post()
  create(@Body() createSensorDto: CreateSensorDto): Sensor {
    return this.sensorsService.create(createSensorDto);
  }

  /** Every sensor. */
  @Get()
  findAll(): Sensor[] {
    return this.sensorsService.findAll();
  }

  /** One sensor. */
  @Get(':id')
  findOne(@Param('id') id: string): Sensor {
    return this.sensorsService.findOne(id);
  }

  /** Changes the given fields of a sensor. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSensorDto: UpdateSensorDto): Sensor {
    return this.sensorsService.update(id, updateSensorDto);
  }

  /** Removes a sensor. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.sensorsService.remove(id);
  }
}
