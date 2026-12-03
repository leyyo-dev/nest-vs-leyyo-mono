import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { Reservation, ReserveBody, Stock, StockPage, StockQuery } from './stock.types.ts';

/** Calls the stock service. */
@Injectable()
export class StockClient {
  constructor(private readonly http: HttpService) {}

  /** The stock of a bike. */
  async one(bikeId: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(`/stock/${encodeURIComponent(bikeId)}`),
    );
    return data;
  }

  /** Holds bikes back for an order. */
  async reserve(body: ReserveBody): Promise<Reservation> {
    const { data } = await firstValueFrom(this.http.post<Reservation>('/stock/reservations', body));
    return data;
  }

  /** The stock, a page at a time. */
  async list(query: StockQuery): Promise<StockPage> {
    const { data } = await firstValueFrom(this.http.get<StockPage>('/stock', { params: query }));
    return data;
  }
}
