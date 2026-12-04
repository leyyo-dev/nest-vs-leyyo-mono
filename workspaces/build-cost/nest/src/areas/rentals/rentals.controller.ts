import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { RentalsService } from './rentals.service.js';
import { CreateRentalDto } from './dto/create-rental.dto.js';
import { UpdateRentalDto } from './dto/update-rental.dto.js';
import { Rental } from './entities/rental.entity.js';

/** The HTTP API of the rentals: `/rentals`. */
@Controller('rentals')
export class RentalsController {
  constructor(private readonly rentalsService: RentalsService) {}

  /** Adds a rental. */
  @Post()
  create(@Body() createRentalDto: CreateRentalDto): Rental {
    return this.rentalsService.create(createRentalDto);
  }

  /** Every rental. */
  @Get()
  findAll(): Rental[] {
    return this.rentalsService.findAll();
  }

  /** One rental. */
  @Get(':id')
  findOne(@Param('id') id: string): Rental {
    return this.rentalsService.findOne(id);
  }

  /** Changes the given fields of a rental. */
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateRentalDto: UpdateRentalDto): Rental {
    return this.rentalsService.update(id, updateRentalDto);
  }

  /** Removes a rental. */
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.rentalsService.remove(id);
  }
}
