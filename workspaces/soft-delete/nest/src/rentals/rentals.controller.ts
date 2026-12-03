import { Body, Controller, Get, Post } from '@nestjs/common';
import { CreateRentalDto } from './create-rental.dto.ts';
import { Rental } from './rental.entity.ts';
import { RentalsService } from './rentals.service.ts';

/** The rentals over HTTP. */
@Controller('rentals')
export class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  /** A new rental of a bike. */
  @Post()
  create(@Body() dto: CreateRentalDto): Promise<Rental> {
    return this.rentals.create(dto);
  }

  /** The rentals with their bikes. */
  @Get()
  findAll(): Promise<Rental[]> {
    return this.rentals.findAll();
  }
}
