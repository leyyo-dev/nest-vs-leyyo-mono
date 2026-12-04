import { HttpService } from '@nestjs/axios';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { AxiosError } from 'axios';
import axiosRetry, {
  exponentialDelay,
  isNetworkOrIdempotentRequestError,
  type IAxiosRetryConfig,
} from 'axios-retry';
import CircuitBreaker from 'opossum';
import { firstValueFrom } from 'rxjs';
import type { Stock } from './stock.ts';
import { warehouseOptions } from './warehouse.options.ts';

const SAFE_METHODS = ['get', 'head', 'options', 'put', 'delete'];

/** axios-retry as its README sets it up: two more tries, exponential waits with its jitter. */
const RETRY_DEFAULT: IAxiosRetryConfig = { retries: 2, retryDelay: exponentialDelay };

/** The same with what a hung service needs: a timeout is tried again, each try with its own limit. */
const RETRY_TIMEOUTS: IAxiosRetryConfig = {
  ...RETRY_DEFAULT,
  shouldResetTimeout: true,
  retryCondition: (error: AxiosError) =>
    isNetworkOrIdempotentRequestError(error) ||
    (error.code === 'ECONNABORTED' && SAFE_METHODS.includes(error.config?.method ?? '')),
};

/** Calls the warehouse service through axios-retry and opossum. */
@Injectable()
export class CommunityWarehouseClient {
  /** The breaker around the call with its time limit and tries. */
  private readonly breaker: CircuitBreaker<[string], Stock>;
  /** A breaker with its own time limit around a call that has none. */
  private readonly breakerOnly: CircuitBreaker<[string], Stock>;

  constructor(private readonly http: HttpService) {
    axiosRetry(this.http.axiosRef, { retries: 0 });
    const options = {
      errorThresholdPercentage: 50,
      volumeThreshold: 4,
      resetTimeout: warehouseOptions.openMs,
    };
    this.breaker = new CircuitBreaker((sku: string) => this.stockRetried(sku), {
      ...options,
      timeout: false,
    });
    this.breakerOnly = new CircuitBreaker((sku: string) => this.stock(sku), {
      ...options,
      timeout: warehouseOptions.timeoutMs,
    });
  }

  /** A time limit and axios-retry with its defaults. */
  stockRetriedByDefault(sku: string): Promise<Stock> {
    return this.stock(sku, { timeout: warehouseOptions.timeoutMs, 'axios-retry': RETRY_DEFAULT });
  }

  /** A time limit and axios-retry told to try a timeout again. */
  stockRetried(sku: string): Promise<Stock> {
    return this.stock(sku, { timeout: warehouseOptions.timeoutMs, 'axios-retry': RETRY_TIMEOUTS });
  }

  /** A reservation through the same tries. */
  async reserveRetried(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.post<Stock>(
        '/reservations',
        { sku },
        { timeout: warehouseOptions.timeoutMs, 'axios-retry': RETRY_TIMEOUTS },
      ),
    );
    return data;
  }

  /** Through the breaker; an open breaker is answered as 503. */
  async stockGuarded(sku: string): Promise<Stock> {
    try {
      return await this.breaker.fire(sku);
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'EOPENBREAKER') {
        throw new ServiceUnavailableException('The warehouse is not available');
      }
      throw error;
    }
  }

  /** Through the same breaker, its error left as it is. */
  stockGuardedRaw(sku: string): Promise<Stock> {
    return this.breaker.fire(sku);
  }

  /** Through the breaker that has the only time limit. */
  stockByBreakerOnly(sku: string): Promise<Stock> {
    return this.breakerOnly.fire(sku);
  }

  private async stock(sku: string, config: object = {}): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(`/stock/${encodeURIComponent(sku)}`, config),
    );
    return data;
  }
}
