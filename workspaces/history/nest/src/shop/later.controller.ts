import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { BikesService } from './bikes.service.ts';
import { DiscountDto } from './discount.dto.ts';
import { StockJob } from './stock.job.ts';
import { SwapDto } from './swap.dto.ts';

/** The methods added later, each written without thinking of the history. */
@Controller('later')
export class LaterController {
  constructor(
    private readonly bikes: BikesService,
    private readonly job: StockJob,
  ) {}

  /** A new price for every bike of a model. */
  @Post('discounts')
  discount(@Body() dto: DiscountDto): Promise<number> {
    return this.bikes.discount(dto.model, dto.price);
  }

  /** Two bikes swap their prices. */
  @Post('swaps')
  swap(@Body() dto: SwapDto): Promise<void> {
    return this.bikes.swap(dto.first, dto.second);
  }

  /** A price written with a statement of the service's own. */
  @Post('raw-prices/:id')
  rawPrice(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.rawPrice(id);
  }

  /** A price set by id. */
  @Post('quick-prices/:id')
  quickPrice(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.quickPrice(id);
  }

  /** A bike deleted by id. */
  @Delete('quick/:id')
  quickRemove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bikes.quickRemove(id);
  }

  /** The bike the job of the start wrote. */
  @Get('job-bike')
  jobBike(): number | undefined {
    return this.job.bikeId;
  }
}
