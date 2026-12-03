import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { WarehouseClient } from '../warehouse/warehouse.client.ts';
import { ClientSignal } from './client-signal.decorator.ts';
import { CountBodyDto } from './count-body.dto.ts';
import { GoneSignal } from './gone-signal.decorator.ts';
import { StockCountService } from './stock-count.service.ts';

/** A quote: how many of the article the shop can promise. */
interface Quote {
  run: string;
  available: number;
}

/** Quotes that take long: the client of the scenarios leaves while they run. */
@Controller('quotes')
export class QuotesController {
  constructor(
    private readonly warehouse: WarehouseClient,
    private readonly stock: StockCountService,
  ) {}

  /** Asks the warehouse and passes the signal of the request on. */
  @Get(':run/warehouse')
  async askWarehouse(
    @Param('run') run: string,
    @ClientSignal() signal: AbortSignal,
  ): Promise<Quote> {
    const { available } = await this.warehouse.stock(run, signal);
    return { run, available };
  }

  /** Asks the warehouse; the developer forgot the signal. */
  @Get(':run/warehouse-forgotten')
  async askWarehouseForgotten(@Param('run') run: string): Promise<Quote> {
    const { available } = await this.warehouse.stock(run);
    return { run, available };
  }

  /** Asks the warehouse and returns the observable of `HttpService`. */
  @Get(':run/warehouse-observable')
  askWarehouseObservable(@Param('run') run: string): Observable<Quote> {
    return this.warehouse.stock$(run).pipe(map(({ available }) => ({ run, available })));
  }

  /** Counts in steps and passes the signal of the request on. */
  @Get(':run/steps')
  async steps(@Param('run') run: string, @ClientSignal() signal: AbortSignal): Promise<Quote> {
    return { run, available: await this.stock.count(run, signal) };
  }

  /** Counts in steps; the developer forgot the signal. */
  @Get(':run/steps-forgotten')
  async stepsForgotten(@Param('run') run: string): Promise<Quote> {
    return { run, available: await this.stock.count(run) };
  }

  /** The count in steps for a request with a JSON body, with the signal of the request. */
  @Post(':run/steps')
  async stepsOfBody(
    @Param('run') run: string,
    @Body() _body: CountBodyDto,
    @ClientSignal() signal: AbortSignal,
  ): Promise<Quote> {
    return { run, available: await this.stock.count(run, signal) };
  }

  /** The same with the signal that watches the response. */
  @Post(':run/steps-gone')
  async stepsOfBodyGone(
    @Param('run') run: string,
    @Body() _body: CountBodyDto,
    @GoneSignal() signal: AbortSignal,
  ): Promise<Quote> {
    return { run, available: await this.stock.count(run, signal) };
  }
}
