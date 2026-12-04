import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateMirrorDto } from './dto/create-mirror.dto.ts';
import { UpdateMirrorDto } from './dto/update-mirror.dto.ts';
import { Mirror } from './entities/mirror.entity.ts';
import { MirrorsService } from './mirrors.service.ts';

/** The HTTP API of the mirrors: `/mirrors`. */
@Controller('mirrors')
export class MirrorsController {
  constructor(private readonly mirrorsService: MirrorsService) {}

  /** Adds a mirror. */
  @Post()
  create(@Body() createMirrorDto: CreateMirrorDto): Mirror {
    return this.mirrorsService.create(createMirrorDto);
  }

  /** Every mirror. */
  @Get()
  findAll(): Mirror[] {
    return this.mirrorsService.findAll();
  }

  /** One mirror. */
  @Get(':id')
  findOne(@Param('id') id: string): Mirror {
    return this.mirrorsService.findOne(id);
  }

  /** Changes the given fields of a mirror. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateMirrorDto: UpdateMirrorDto): Mirror {
    return this.mirrorsService.update(id, updateMirrorDto);
  }

  /** Removes a mirror. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.mirrorsService.remove(id);
  }
}
