import { Inject, Input, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import type { HttpClient } from '@leyyo/http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { WarehouseClient, type Stock } from '../warehouse/warehouse.client.ts';
import { QuoteDto, type Quote } from './quote.dto.ts';
import { SkuPathDto } from './sku-path.dto.ts';

/** Quotes that ask the warehouse: one route per client. */
@Controller({ path: '/quotes' })
@Public()
export class QuotesController {
  @Inject(WarehouseClient)
  private accessor _warehouse!: WarehouseClient;

  /** Through the client without a time limit. */
  @Get('/none/:sku')
  @Input(SkuPathDto)
  @Output(QuoteDto)
  none(input: SkuPathDto): Promise<Quote> {
    return this._quote(this._warehouse.bare, input.sku);
  }

  /** Through the client with a time limit. */
  @Get('/timeout/:sku')
  @Input(SkuPathDto)
  @Output(QuoteDto)
  timeout(input: SkuPathDto): Promise<Quote> {
    return this._quote(this._warehouse.limited, input.sku);
  }

  /** Through the client with a time limit and retries. */
  @Get('/retry/:sku')
  @Input(SkuPathDto)
  @Output(QuoteDto)
  retry(input: SkuPathDto): Promise<Quote> {
    return this._quote(this._warehouse.retried, input.sku);
  }

  /** Through the client with a time limit, retries and the circuit breaker. */
  @Get('/breaker/:sku')
  @Input(SkuPathDto)
  @Output(QuoteDto)
  breaker(input: SkuPathDto): Promise<Quote> {
    return this._quote(this._warehouse.guarded, input.sku);
  }

  private async _quote(client: HttpClient, sku: string): Promise<Quote> {
    const { body } = await client.get<Stock>(`/stock/${encodeURIComponent(sku)}`);
    return { sku, available: body.available };
  }
}
