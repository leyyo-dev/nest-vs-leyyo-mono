import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { SharedBikesClient } from './bikes.client.ts';
import { DeskNewBikeDto } from '../client/desk-new-bike.dto.ts';
import { DeskPriceDto } from '../client/desk-price.dto.ts';

/** The desk of src/client, unchanged, on the client with the shared types. */
@Controller('shared-desk')
export class SharedDeskController {
  constructor(private readonly bikes: SharedBikesClient) {}

  /** How many bikes the shop has. */
  @Get('count')
  async count(): Promise<{ count: number }> {
    const bikes = await this.bikes.findAll();
    return { count: bikes.length };
  }

  /** The price label of a bike. */
  @Get('labels/:bikeId')
  async label(@Param('bikeId') bikeId: string): Promise<{ label: string }> {
    const bike = await this.bikes.findOne(bikeId);
    return { label: `${bike.model}: ${(bike.price / 100).toFixed(2)} EUR` };
  }

  /** Adds a bike to the shop. */
  @Post('bikes')
  async add(@Body() body: DeskNewBikeDto): Promise<{ id: string }> {
    const bike = await this.bikes.create({ model: body.model, price: body.price });
    return { id: bike.id };
  }

  /** Changes the price of a bike. */
  @Patch('prices/:bikeId')
  async reprice(
    @Param('bikeId') bikeId: string,
    @Body() body: DeskPriceDto,
  ): Promise<{ price: number }> {
    const bike = await this.bikes.update(bikeId, { price: body.price });
    return { price: bike.price };
  }

  /** Takes a bike out of the shop. */
  @Delete('bikes/:bikeId')
  async drop(@Param('bikeId') bikeId: string): Promise<{ removed: boolean }> {
    await this.bikes.remove(bikeId);
    return { removed: true };
  }
}
