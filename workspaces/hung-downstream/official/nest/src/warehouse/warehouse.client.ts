import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ResilienceService, type ResiliencePolicy } from '@nestjs/resilience';
import { firstValueFrom } from 'rxjs';
import type { Stock } from './stock.ts';

/**
 * Calls the warehouse service: one method per row of the topic, each through a preset of
 * `ResilienceModule.forRoot`. Every try gets the signal of its attempt, so a try that runs out of
 * time is canceled at the warehouse.
 */
@Injectable()
export class WarehouseClient {
  private readonly _forgotten: ResiliencePolicy;
  private readonly _timeout: ResiliencePolicy;
  private readonly _retry: ResiliencePolicy;
  private readonly _guarded: ResiliencePolicy;

  constructor(
    private readonly http: HttpService,
    resilience: ResilienceService,
  ) {
    this._forgotten = resilience.preset('warehouse-forgotten');
    this._timeout = resilience.preset('warehouse-timeout');
    this._retry = resilience.preset('warehouse-retry');
    this._guarded = resilience.preset('warehouse');
  }

  /** Retries without a time limit, the limit forgotten. */
  stockForgotten(sku: string): Promise<Stock> {
    return this._forgotten.execute(({ signal }) => this.stockOf(sku, signal));
  }

  /** A time limit. */
  stockLimited(sku: string): Promise<Stock> {
    return this._timeout.execute(({ signal }) => this.stockOf(sku, signal));
  }

  /** A time limit and two more tries. */
  stockRetried(sku: string): Promise<Stock> {
    return this._retry.execute(({ signal }) => this.stockOf(sku, signal));
  }

  /** A reservation through the same tries. */
  reserveRetried(sku: string): Promise<Stock> {
    return this._retry.execute(({ signal }) => this.reserve(sku, signal));
  }

  /** The time limit, the tries and the circuit breaker. */
  stockGuarded(sku: string): Promise<Stock> {
    return this._guarded.execute(({ signal }) => this.stockOf(sku, signal));
  }

  /** A reservation, once, with the signal of the attempt the handler runs in. */
  async reserve(sku: string, signal: AbortSignal): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.post<Stock>('/reservations', { sku }, { signal }),
    );
    return data;
  }

  private async stockOf(sku: string, signal: AbortSignal): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(`/stock/${encodeURIComponent(sku)}`, { signal }),
    );
    return data;
  }
}
