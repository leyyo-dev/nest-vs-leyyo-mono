import { Controller, Get, Param, SerializeOptions } from '@nestjs/common';
import type { Bike } from '../shop/bike-data.ts';
import { BikeDto } from '../shop/bike.dto.ts';
import { StockService } from '../shop/stock.service.ts';
import { ExposedBikeDto } from './exposed-bike.dto.ts';

/** The bikes of the web shop over HTTP; the mistake: the handlers return the row as it is kept. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly stock: StockService) {}

  /** One bike; the return type says `Bike`, the value has the cost too. */
  @Get(':id')
  one(@Param('id') id: string): Bike {
    return this.stock.bikeOf(id);
  }

  /** The same with the class of the answer given to the serializer. */
  @Get(':id/typed')
  @SerializeOptions({ type: BikeDto })
  typed(@Param('id') id: string): Bike {
    return this.stock.bikeOf(id);
  }

  /** The same with a class whose fields are exposed one by one, and everything else left out. */
  @Get(':id/exposed')
  @SerializeOptions({ type: ExposedBikeDto, excludeExtraneousValues: true })
  exposed(@Param('id') id: string): Bike {
    return this.stock.bikeOf(id);
  }
}
