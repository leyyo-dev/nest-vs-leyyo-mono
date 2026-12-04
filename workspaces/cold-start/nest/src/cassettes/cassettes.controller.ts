import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateCassetteDto } from './dto/create-cassette.dto.ts';
import { UpdateCassetteDto } from './dto/update-cassette.dto.ts';
import { Cassette } from './entities/cassette.entity.ts';
import { CassettesService } from './cassettes.service.ts';

/** The HTTP API of the cassettes: `/cassettes`. */
@Controller('cassettes')
export class CassettesController {
  constructor(private readonly cassettesService: CassettesService) {}

  /** Adds a cassette. */
  @Post()
  create(@Body() createCassetteDto: CreateCassetteDto): Cassette {
    return this.cassettesService.create(createCassetteDto);
  }

  /** Every cassette. */
  @Get()
  findAll(): Cassette[] {
    return this.cassettesService.findAll();
  }

  /** One cassette. */
  @Get(':id')
  findOne(@Param('id') id: string): Cassette {
    return this.cassettesService.findOne(id);
  }

  /** Changes the given fields of a cassette. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateCassetteDto: UpdateCassetteDto): Cassette {
    return this.cassettesService.update(id, updateCassetteDto);
  }

  /** Removes a cassette. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.cassettesService.remove(id);
  }
}
