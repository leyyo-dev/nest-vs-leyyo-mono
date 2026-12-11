import { Inject, Input, Output, type HandlerContext } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WarehouseClient, type Stock } from '../warehouse/warehouse.client.ts';
import { CountBodyDto } from './count-body.dto.ts';
import { QuoteDto, type Quote } from './quote.dto.ts';
import { RunPathDto } from './run-path.dto.ts';
import { StockCount } from './stock-count.ts';

/** Quotes that take long: the client of the scenarios leaves while they run. */
@Controller({ path: '/quotes' })
@Public()
export class QuotesController {
  @Inject(WarehouseClient)
  private accessor _warehouse!: WarehouseClient;
  @Inject(StockCount)
  private accessor _stock!: StockCount;

  /** Asks the warehouse and passes the signal of the call on. */
  @Get('/:run/warehouse')
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouse(input: RunPathDto, ctx: HandlerContext): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { body } = await this._warehouse.http.get<Stock>(path, { signal: ctx.signal });
    return { run: input.run, available: body.available };
  }

  /** Asks the warehouse and passes no signal: the client takes the call's by itself. */
  @Get('/:run/warehouse-forgotten')
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouseForgotten(input: RunPathDto): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { body } = await this._warehouse.http.get<Stock>(path);
    return { run: input.run, available: body.available };
  }

  /** Asks the warehouse for work that must outlive the call: a signal that never aborts. */
  @Get('/:run/warehouse-detached')
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouseDetached(input: RunPathDto): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { signal } = new AbortController();
    const { body } = await this._warehouse.http.get<Stock>(path, { signal });
    return { run: input.run, available: body.available };
  }

  /** Counts in steps and passes the signal of the call on. */
  @Get('/:run/steps')
  @Input(RunPathDto)
  @Output(QuoteDto)
  async steps(input: RunPathDto, ctx: HandlerContext): Promise<Quote> {
    return { run: input.run, available: await this._stock.count(input.run, ctx.signal) };
  }

  /** Counts in steps; the developer forgot the signal. */
  @Get('/:run/steps-forgotten')
  @Input(RunPathDto)
  @Output(QuoteDto)
  async stepsForgotten(input: RunPathDto): Promise<Quote> {
    return { run: input.run, available: await this._stock.count(input.run) };
  }

  /** The count in steps for a request with a JSON body. */
  @Post('/:run/steps')
  @Input(CountBodyDto)
  @Output(QuoteDto)
  async stepsOfBody(input: CountBodyDto, ctx: HandlerContext): Promise<Quote> {
    return { run: input.run, available: await this._stock.count(input.run, ctx.signal) };
  }
}
