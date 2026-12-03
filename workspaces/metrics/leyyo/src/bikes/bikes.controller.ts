import { Inject, Input, NotFoundError, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeDto, BikeIdInput, type Bike } from './bike.dto.ts';
import { BikeRepo } from './bike.repo.ts';

/** The bikes over HTTP. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** One bike; 404 when the shop has none with the id. */
  @Get('/:bikeId')
  @Input(BikeIdInput)
  @Output(BikeDto)
  async read(input: BikeIdInput): Promise<Bike> {
    const bike = await this._bikes.find(input.bikeId);
    if (bike === undefined) {
      throw new NotFoundError({ entity: 'bike', id: input.bikeId });
    }
    return bike;
  }
}
