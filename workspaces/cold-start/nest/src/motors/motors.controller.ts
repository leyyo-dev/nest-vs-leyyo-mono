import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateMotorDto } from './dto/create-motor.dto.ts';
import { UpdateMotorDto } from './dto/update-motor.dto.ts';
import { Motor } from './entities/motor.entity.ts';
import { MotorsService } from './motors.service.ts';

/** The HTTP API of the motors: `/motors`. */
@Controller('motors')
export class MotorsController {
  constructor(private readonly motorsService: MotorsService) {}

  /** Adds a motor. */
  @Post()
  create(@Body() createMotorDto: CreateMotorDto): Motor {
    return this.motorsService.create(createMotorDto);
  }

  /** Every motor. */
  @Get()
  findAll(): Motor[] {
    return this.motorsService.findAll();
  }

  /** One motor. */
  @Get(':id')
  findOne(@Param('id') id: string): Motor {
    return this.motorsService.findOne(id);
  }

  /** Changes the given fields of a motor. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateMotorDto: UpdateMotorDto): Motor {
    return this.motorsService.update(id, updateMotorDto);
  }

  /** Removes a motor. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.motorsService.remove(id);
  }
}
