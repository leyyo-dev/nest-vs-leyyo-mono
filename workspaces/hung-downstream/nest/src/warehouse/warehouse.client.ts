import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom, retry, throwError, timer, type Observable } from 'rxjs';
import type { Stock } from './stock.ts';
import { warehouseOptions } from './warehouse.options.ts';

const RETRIES = 2;
const MAX_DELAY_MS = 30_000;

/** Calls the warehouse service: one method per row of the topic, each with one more protection. */
@Injectable()
export class WarehouseClient {
  constructor(private readonly http: HttpService) {}

  /** No time limit written: axios waits as long as the warehouse does. */
  async stock(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(this.http.get<Stock>(this.pathOf(sku)));
    return data;
  }

  /** A time limit. */
  async stockLimited(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(this.pathOf(sku), { timeout: warehouseOptions.timeoutMs }),
    );
    return data;
  }

  /** A time limit and two more tries. */
  async stockRetried(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.retried(this.http.get<Stock>(this.pathOf(sku), { timeout: warehouseOptions.timeoutMs })),
    );
    return data;
  }

  /** A reservation through the same tries. */
  async reserveRetried(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.retried(
        this.http.post<Stock>('/reservations', { sku }, { timeout: warehouseOptions.timeoutMs }),
      ),
    );
    return data;
  }

  /**
   * Tries again when the warehouse could not be reached, did not answer in time or answered 502,
   * 503 or 504; the waits double and are spread at random (full jitter), by hand.
   */
  private retried<T>(source: Observable<T>): Observable<T> {
    return source.pipe(
      retry({
        count: RETRIES,
        delay: (error: unknown, attempt) => {
          const status = isAxiosError(error) ? error.response?.status : undefined;
          if (!isAxiosError(error) || (status !== undefined && ![502, 503, 504].includes(status))) {
            return throwError(() => error);
          }
          const delayMs = Math.min(
            warehouseOptions.retryDelayMs * 2 ** (attempt - 1),
            MAX_DELAY_MS,
          );
          return timer(Math.round(Math.random() * delayMs));
        },
      }),
    );
  }

  private pathOf(sku: string): string {
    return `/stock/${encodeURIComponent(sku)}`;
  }
}
