import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreatePannierDto } from './dto/create-pannier.dto.ts';
import { UpdatePannierDto } from './dto/update-pannier.dto.ts';
import { Pannier } from './entities/pannier.entity.ts';
import { PanniersService } from './panniers.service.ts';

/** The HTTP API of the panniers: `/panniers`. */
@Controller('panniers')
export class PanniersController {
  constructor(private readonly panniersService: PanniersService) {}

  /** Adds a pannier. */
  @Post()
  create(@Body() createPannierDto: CreatePannierDto): Pannier {
    return this.panniersService.create(createPannierDto);
  }

  /** Every pannier. */
  @Get()
  findAll(): Pannier[] {
    return this.panniersService.findAll();
  }

  /** One pannier. */
  @Get(':id')
  findOne(@Param('id') id: string): Pannier {
    return this.panniersService.findOne(id);
  }

  /** Changes the given fields of a pannier. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePannierDto: UpdatePannierDto): Pannier {
    return this.panniersService.update(id, updatePannierDto);
  }

  /** Removes a pannier. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.panniersService.remove(id);
  }
}
