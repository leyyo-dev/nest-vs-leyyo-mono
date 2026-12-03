import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom, map, type Observable } from 'rxjs';

/** What the warehouse answers for a stock count. */
export interface Stock {
  run: string;
  available: number;
}

/** Calls the warehouse service. */
@Injectable()
export class WarehouseClient {
  constructor(private readonly http: HttpService) {}

  /** The stock as a promise, the way the documentation awaits `HttpService`; the signal cancels it. */
  async stock(run: string, signal?: AbortSignal): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(`/stock/${encodeURIComponent(run)}`, signal ? { signal } : {}),
    );
    return data;
  }

  /** The stock as the observable of `HttpService`, for a handler that returns it. */
  stock$(run: string): Observable<Stock> {
    return this.http
      .get<Stock>(`/stock/${encodeURIComponent(run)}`)
      .pipe(map((response) => response.data));
  }
}
