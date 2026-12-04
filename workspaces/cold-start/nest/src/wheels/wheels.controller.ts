import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateWheelDto } from './dto/create-wheel.dto.ts';
import { UpdateWheelDto } from './dto/update-wheel.dto.ts';
import { Wheel } from './entities/wheel.entity.ts';
import { WheelsService } from './wheels.service.ts';

/** The HTTP API of the wheels: `/wheels`. */
@Controller('wheels')
export class WheelsController {
  constructor(private readonly wheelsService: WheelsService) {}

  /** Adds a wheel. */
  @Post()
  create(@Body() createWheelDto: CreateWheelDto): Wheel {
    return this.wheelsService.create(createWheelDto);
  }

  /** Every wheel. */
  @Get()
  findAll(): Wheel[] {
    return this.wheelsService.findAll();
  }

  /** One wheel. */
  @Get(':id')
  findOne(@Param('id') id: string): Wheel {
    return this.wheelsService.findOne(id);
  }

  /** Changes the given fields of a wheel. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateWheelDto: UpdateWheelDto): Wheel {
    return this.wheelsService.update(id, updateWheelDto);
  }

  /** Removes a wheel. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.wheelsService.remove(id);
  }
}
