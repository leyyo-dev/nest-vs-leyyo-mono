import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateKickstandDto } from './dto/create-kickstand.dto.ts';
import { UpdateKickstandDto } from './dto/update-kickstand.dto.ts';
import { Kickstand } from './entities/kickstand.entity.ts';
import { KickstandsService } from './kickstands.service.ts';

/** The HTTP API of the kickstands: `/kickstands`. */
@Controller('kickstands')
export class KickstandsController {
  constructor(private readonly kickstandsService: KickstandsService) {}

  /** Adds a kickstand. */
  @Post()
  create(@Body() createKickstandDto: CreateKickstandDto): Kickstand {
    return this.kickstandsService.create(createKickstandDto);
  }

  /** Every kickstand. */
  @Get()
  findAll(): Kickstand[] {
    return this.kickstandsService.findAll();
  }

  /** One kickstand. */
  @Get(':id')
  findOne(@Param('id') id: string): Kickstand {
    return this.kickstandsService.findOne(id);
  }

  /** Changes the given fields of a kickstand. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateKickstandDto: UpdateKickstandDto): Kickstand {
    return this.kickstandsService.update(id, updateKickstandDto);
  }

  /** Removes a kickstand. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.kickstandsService.remove(id);
  }
}
