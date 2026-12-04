import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateShifterDto } from './dto/create-shifter.dto.ts';
import { UpdateShifterDto } from './dto/update-shifter.dto.ts';
import { Shifter } from './entities/shifter.entity.ts';
import { ShiftersService } from './shifters.service.ts';

/** The HTTP API of the shifters: `/shifters`. */
@Controller('shifters')
export class ShiftersController {
  constructor(private readonly shiftersService: ShiftersService) {}

  /** Adds a shifter. */
  @Post()
  create(@Body() createShifterDto: CreateShifterDto): Shifter {
    return this.shiftersService.create(createShifterDto);
  }

  /** Every shifter. */
  @Get()
  findAll(): Shifter[] {
    return this.shiftersService.findAll();
  }

  /** One shifter. */
  @Get(':id')
  findOne(@Param('id') id: string): Shifter {
    return this.shiftersService.findOne(id);
  }

  /** Changes the given fields of a shifter. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateShifterDto: UpdateShifterDto): Shifter {
    return this.shiftersService.update(id, updateShifterDto);
  }

  /** Removes a shifter. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.shiftersService.remove(id);
  }
}
