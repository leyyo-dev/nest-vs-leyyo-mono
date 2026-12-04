import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateJerseyDto } from './dto/create-jersey.dto.ts';
import { UpdateJerseyDto } from './dto/update-jersey.dto.ts';
import { Jersey } from './entities/jersey.entity.ts';
import { JerseysService } from './jerseys.service.ts';

/** The HTTP API of the jerseys: `/jerseys`. */
@Controller('jerseys')
export class JerseysController {
  constructor(private readonly jerseysService: JerseysService) {}

  /** Adds a jersey. */
  @Post()
  create(@Body() createJerseyDto: CreateJerseyDto): Jersey {
    return this.jerseysService.create(createJerseyDto);
  }

  /** Every jersey. */
  @Get()
  findAll(): Jersey[] {
    return this.jerseysService.findAll();
  }

  /** One jersey. */
  @Get(':id')
  findOne(@Param('id') id: string): Jersey {
    return this.jerseysService.findOne(id);
  }

  /** Changes the given fields of a jersey. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateJerseyDto: UpdateJerseyDto): Jersey {
    return this.jerseysService.update(id, updateJerseyDto);
  }

  /** Removes a jersey. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.jerseysService.remove(id);
  }
}
