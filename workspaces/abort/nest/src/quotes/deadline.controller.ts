import { Controller, Get, Param, UseInterceptors } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map } from 'rxjs';
import { WarehouseClient } from '../warehouse/warehouse.client.ts';
import { GoneSignal } from './gone-signal.decorator.ts';
import { StockCountService } from './stock-count.service.ts';
import { TimeoutInterceptor } from './timeout.interceptor.ts';

/** A quote: how many of the article the shop can promise. */
interface Quote {
  run: string;
  available: number;
}

/** Quotes with a time limit of their own, shorter than their work. */
@Controller('deadline')
@UseInterceptors(new TimeoutInterceptor(300))
export class DeadlineController {
  constructor(
    private readonly warehouse: WarehouseClient,
    private readonly stock: StockCountService,
  ) {}

  /** Asks the warehouse within 300 ms, with the signal of the request. */
  @Get(':run/warehouse')
  async askWarehouse(@Param('run') run: string, @GoneSignal() signal: AbortSignal): Promise<Quote> {
    const { available } = await this.warehouse.stock(run, signal);
    return { run, available };
  }

  /** Asks the warehouse within 300 ms and returns the observable of `HttpService`. */
  @Get(':run/warehouse-observable')
  askWarehouseObservable(@Param('run') run: string): Observable<Quote> {
    return this.warehouse.stock$(run).pipe(map(({ available }) => ({ run, available })));
  }

  /** Asks the warehouse within 300 ms; the time limit is joined to the signal by hand. */
  @Get(':run/warehouse-by-hand')
  async askWarehouseByHand(
    @Param('run') run: string,
    @GoneSignal() signal: AbortSignal,
  ): Promise<Quote> {
    const limited = AbortSignal.any([signal, AbortSignal.timeout(300)]);
    const { available } = await this.warehouse.stock(run, limited);
    return { run, available };
  }

  /** Counts in steps within 300 ms, with the signal of the request. */
  @Get(':run/steps')
  async steps(@Param('run') run: string, @GoneSignal() signal: AbortSignal): Promise<Quote> {
    return { run, available: await this.stock.count(run, signal) };
  }

  /** Counts in steps within 300 ms; the time limit is joined to the signal by hand. */
  @Get(':run/steps-by-hand')
  async stepsByHand(@Param('run') run: string, @GoneSignal() signal: AbortSignal): Promise<Quote> {
    const limited = AbortSignal.any([signal, AbortSignal.timeout(300)]);
    return { run, available: await this.stock.count(run, limited) };
  }
}
