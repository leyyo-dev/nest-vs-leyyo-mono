import { Controller, Get, Module } from '@nestjs/common';
import { RentalsService } from '../areas/rentals.service.ts';

/** `GET /rentals`: the return date of a rental. */
@Controller('rentals')
class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  /** Asks the service of the area. */
  @Get()
  dueDate(): string | Promise<string> {
    return this.rentals.dueDate('2026-11-27T10:00:00Z', 3);
  }
}

/** The rentals area, imported by the application module. */
@Module({ controllers: [RentalsController], providers: [RentalsService] })
export class RentalsModule {}
