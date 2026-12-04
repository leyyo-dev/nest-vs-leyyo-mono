import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateDisplayDto } from './dto/create-display.dto.ts';
import { UpdateDisplayDto } from './dto/update-display.dto.ts';
import { Display } from './entities/display.entity.ts';
import { DisplaysService } from './displays.service.ts';

/** The HTTP API of the displays: `/displays`. */
@Controller('displays')
export class DisplaysController {
  constructor(private readonly displaysService: DisplaysService) {}

  /** Adds a display. */
  @Post()
  create(@Body() createDisplayDto: CreateDisplayDto): Display {
    return this.displaysService.create(createDisplayDto);
  }

  /** Every display. */
  @Get()
  findAll(): Display[] {
    return this.displaysService.findAll();
  }

  /** One display. */
  @Get(':id')
  findOne(@Param('id') id: string): Display {
    return this.displaysService.findOne(id);
  }

  /** Changes the given fields of a display. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDisplayDto: UpdateDisplayDto): Display {
    return this.displaysService.update(id, updateDisplayDto);
  }

  /** Removes a display. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.displaysService.remove(id);
  }
}
