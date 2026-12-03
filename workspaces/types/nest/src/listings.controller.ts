import { Body, Controller, Post } from '@nestjs/common';
import { CreateBikeDto } from './create-bike.dto.ts';
import type { BikeListing, CreateBike } from './listing.ts';

/** The used bikes customers offer. */
@Controller('listings')
export class ListingsController {
  private _count = 0;

  /** Adds a listing; the body is spread into the answer, as a quick handler does. */
  @Post()
  create(@Body() input: CreateBikeDto): BikeListing {
    return this._listing(input);
  }

  /** The same route with the body typed by the interface. */
  @Post('interface')
  createFromInterface(@Body() input: CreateBike): BikeListing {
    return this._listing(input);
  }

  private _listing(input: CreateBike): BikeListing {
    this._count += 1;
    return { isElectric: false, ...input, id: `listing-${String(this._count)}` };
  }
}
