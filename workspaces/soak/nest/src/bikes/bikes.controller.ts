import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { BikeShelfService } from './bike-shelf.service.ts';
import type { Bike } from './bike.ts';
import { NewBikeDto } from './new-bike.dto.ts';
import { PageQueryDto } from './page-query.dto.ts';

/** A page of bikes with how the list was cut. */
interface BikePage {
  readonly items: Bike[];
  readonly pagination: { readonly limit: number; readonly offset: number; readonly total: number };
}

/** The bikes over HTTP: a list, a read and a validated write. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly shelf: BikeShelfService) {}

  /** A page of the bikes (`limit`, `offset`). */
  @Get()
  list(@Query() query: PageQueryDto): BikePage {
    const bikes = this.shelf.all();
    return {
      items: bikes.slice(query.offset, query.offset + query.limit),
      pagination: { limit: query.limit, offset: query.offset, total: bikes.length },
    };
  }

  /** One bike; 404 when the shelf has none with the id. */
  @Get(':bikeId')
  read(@Param('bikeId', ParseIntPipe) bikeId: number): Bike {
    const bike = this.shelf.find(bikeId);
    if (bike === undefined) {
      throw new NotFoundException(`Bike ${String(bikeId)} not found`);
    }
    return bike;
  }

  /** Puts a bike on the shelf; 400 when a field breaks its rule. */
  @Post()
  add(@Body() input: NewBikeDto): Bike {
    return this.shelf.add({
      name: input.name,
      category: input.category,
      priceCents: input.priceCents,
    });
  }
}
