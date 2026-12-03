import { Controller, Get, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import { Bike } from './bike.entity.ts';
import { BikesService } from './bikes.service.ts';

/** The bikes over HTTP. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikes: BikesService) {}

  /** One bike; 404 when the shop has none with the id. */
  @Get(':bikeId')
  async read(@Param('bikeId', ParseIntPipe) bikeId: number): Promise<Bike> {
    const bike = await this.bikes.find(bikeId);
    if (bike === null) {
      throw new NotFoundException(`bike ${String(bikeId)}`);
    }
    return bike;
  }
}
