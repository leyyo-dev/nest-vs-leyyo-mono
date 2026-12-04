import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateTubeDto } from './dto/create-tube.dto.ts';
import { UpdateTubeDto } from './dto/update-tube.dto.ts';
import { Tube } from './entities/tube.entity.ts';
import { TubesService } from './tubes.service.ts';

/** The HTTP API of the tubes: `/tubes`. */
@Controller('tubes')
export class TubesController {
  constructor(private readonly tubesService: TubesService) {}

  /** Adds a tube. */
  @Post()
  create(@Body() createTubeDto: CreateTubeDto): Tube {
    return this.tubesService.create(createTubeDto);
  }

  /** Every tube. */
  @Get()
  findAll(): Tube[] {
    return this.tubesService.findAll();
  }

  /** One tube. */
  @Get(':id')
  findOne(@Param('id') id: string): Tube {
    return this.tubesService.findOne(id);
  }

  /** Changes the given fields of a tube. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTubeDto: UpdateTubeDto): Tube {
    return this.tubesService.update(id, updateTubeDto);
  }

  /** Removes a tube. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.tubesService.remove(id);
  }
}
