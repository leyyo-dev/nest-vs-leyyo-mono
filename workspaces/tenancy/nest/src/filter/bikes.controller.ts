import { CacheInterceptor } from '@nestjs/cache-manager';
import type { RequiredEntityData } from '@mikro-orm/core';
import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { Bike } from './bike.entity.ts';
import { BikesRepository } from './bikes.repository.ts';
import { NewBikeDto } from '../hand/new-bike.dto.ts';
import { PriceListService } from './price-list.service.ts';
import type { JobOutcome } from '../hand/stock.job.ts';
import { TenantCacheInterceptor } from '../hand/tenant-cache.interceptor.ts';
import { StockJob } from './stock.job.ts';

/** The bikes of the caller's shop. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly bikes: BikesRepository) {}

  /** The bikes of the shop. */
  @Get()
  list(): Promise<Bike[]> {
    return this.bikes.findAll();
  }

  /** One bike of the shop; 404 for an id the shop has not. */
  @Get(':id')
  async one(@Param('id') id: string): Promise<Bike> {
    const bike = await this.bikes.findOne(id);
    if (bike === null) {
      throw new NotFoundException();
    }
    return bike;
  }

  /** A new bike of the shop. */
  @Post()
  add(@Body() dto: NewBikeDto): Promise<Bike> {
    return this.bikes.add(dto);
  }
}

/** The methods added later, each written without thinking of the shop. */
@Controller('later')
export class LaterController {
  constructor(
    private readonly bikes: BikesRepository,
    private readonly priceList: PriceListService,
    private readonly job: StockJob,
  ) {}

  /** A new list: the bikes under 1000. */
  @Get('sale')
  sale(): Promise<Bike[]> {
    return this.bikes.findOnSale();
  }

  /** A new read by id: the price label of a bike. */
  @Get('labels/:id')
  async label(@Param('id') id: string): Promise<string | undefined> {
    const bike = await this.bikes.findOne(id);
    return bike === null ? undefined : `${bike.model}: ${String(bike.price)}`;
  }

  /** A new write: an import that hands the body to the repository as it came. */
  @Post('imports')
  import(@Body() body: RequiredEntityData<Bike>): Promise<Bike> {
    return this.bikes.import(body);
  }

  /** The cached price list, keyed with the tenant. */
  @Get('prices')
  @UseInterceptors(TenantCacheInterceptor)
  prices(): Promise<string[]> {
    return this.priceList.lines('prices');
  }

  /** The cached price list added later, with the interceptor of the documentation as it is. */
  @Get('quick-prices')
  @UseInterceptors(CacheInterceptor)
  quick(): Promise<string[]> {
    return this.priceList.lines('quick');
  }

  /** How often the price lists were loaded, and what the jobs of the start saw. */
  @Get('report')
  report(): { loads: { prices: number; quick: number }; jobs: readonly JobOutcome[] } {
    return { loads: this.priceList.loads, jobs: this.job.outcomes };
  }
}
