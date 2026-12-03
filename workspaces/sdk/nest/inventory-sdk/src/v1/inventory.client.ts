import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import type { Reservation, ReserveBody, Stock } from './stock.interface.ts';

/** Calls the inventory service. */
@Injectable()
export class InventoryClient {
  constructor(private readonly http: HttpService) {}

  /** How many of an article are left. */
  async one(sku: string): Promise<Stock> {
    const { data } = await firstValueFrom(
      this.http.get<Stock>(`/inventory/${encodeURIComponent(sku)}`),
    );
    return data;
  }

  /** Holds articles back for an order. */
  async reserve(body: ReserveBody): Promise<Reservation> {
    const { data } = await firstValueFrom(
      this.http.post<Reservation>('/inventory/reservations', body),
    );
    return data;
  }
}
