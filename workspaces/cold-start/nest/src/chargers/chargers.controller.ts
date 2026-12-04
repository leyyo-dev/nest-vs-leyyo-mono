import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateChargerDto } from './dto/create-charger.dto.ts';
import { UpdateChargerDto } from './dto/update-charger.dto.ts';
import { Charger } from './entities/charger.entity.ts';
import { ChargersService } from './chargers.service.ts';

/** The HTTP API of the chargers: `/chargers`. */
@Controller('chargers')
export class ChargersController {
  constructor(private readonly chargersService: ChargersService) {}

  /** Adds a charger. */
  @Post()
  create(@Body() createChargerDto: CreateChargerDto): Charger {
    return this.chargersService.create(createChargerDto);
  }

  /** Every charger. */
  @Get()
  findAll(): Charger[] {
    return this.chargersService.findAll();
  }

  /** One charger. */
  @Get(':id')
  findOne(@Param('id') id: string): Charger {
    return this.chargersService.findOne(id);
  }

  /** Changes the given fields of a charger. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateChargerDto: UpdateChargerDto): Charger {
    return this.chargersService.update(id, updateChargerDto);
  }

  /** Removes a charger. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.chargersService.remove(id);
  }
}
