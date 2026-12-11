import { Inject, Input, Output, Timeout, type HandlerContext } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WarehouseClient, type Stock } from '../warehouse/warehouse.client.ts';
import { QuoteDto, type Quote } from './quote.dto.ts';
import { RunPathDto } from './run-path.dto.ts';
import { StockCount } from './stock-count.ts';

/** Quotes with a time limit of their own, shorter than their work. */
@Controller({ path: '/deadline' })
@Public()
export class DeadlineController {
  @Inject(WarehouseClient)
  private accessor _warehouse!: WarehouseClient;
  @Inject(StockCount)
  private accessor _stock!: StockCount;

  /** Asks the warehouse within 300 ms, with the signal of the call. */
  @Get('/:run/warehouse')
  @Timeout(300)
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouse(input: RunPathDto, ctx: HandlerContext): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { body } = await this._warehouse.http.get<Stock>(path, { signal: ctx.signal });
    return { run: input.run, available: body.available };
  }

  /** Asks the warehouse within 300 ms and passes no signal: the client takes the call's. */
  @Get('/:run/warehouse-forgotten')
  @Timeout(300)
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouseForgotten(input: RunPathDto): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { body } = await this._warehouse.http.get<Stock>(path);
    return { run: input.run, available: body.available };
  }

  /** Asks the warehouse within 300 ms for work that must outlive the call: a signal that never aborts. */
  @Get('/:run/warehouse-detached')
  @Timeout(300)
  @Input(RunPathDto)
  @Output(QuoteDto)
  async warehouseDetached(input: RunPathDto): Promise<Quote> {
    const path = `/stock/${encodeURIComponent(input.run)}`;
    const { signal } = new AbortController();
    const { body } = await this._warehouse.http.get<Stock>(path, { signal });
    return { run: input.run, available: body.available };
  }

  /** Counts in steps within 300 ms, with the signal of the call. */
  @Get('/:run/steps')
  @Timeout(300)
  @Input(RunPathDto)
  @Output(QuoteDto)
  async steps(input: RunPathDto, ctx: HandlerContext): Promise<Quote> {
    return { run: input.run, available: await this._stock.count(input.run, ctx.signal) };
  }
}
