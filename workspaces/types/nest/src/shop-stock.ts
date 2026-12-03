import { Injectable } from '@nestjs/common';

/** A bike as the stock keeps it: with what the shop paid for it, which no client may see. */
export interface StockBike {
  readonly id: string;
  readonly name: string;
  readonly gears: number;
  readonly priceCents: number;
  readonly costCents: number;
}

/** A customer as the stock keeps it: with the hash of the password. */
export interface StockCustomer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
}

/** A cut of the stock, as a handler returns it: plain records, typed by no DTO. */
export interface StockPage<T> {
  readonly items: T[];
  readonly pagination: { readonly limit: number; readonly offset: number; readonly total: number };
}

/** The bikes and customers of Velo in memory, the same records as the Leyyo application's. */
@Injectable()
export class ShopStock {
  readonly bikes: readonly StockBike[] = [
    { id: 'bike-000001', name: 'Rondine', gears: 22, priceCents: 249_900, costCents: 161_000 },
    { id: 'bike-000002', name: 'Birk', gears: 7, priceCents: 79_900, costCents: 48_500 },
  ];
  readonly customers: readonly StockCustomer[] = [
    {
      id: 'zofia-wojcik',
      name: 'Zofia Wójcik',
      email: 'zofia.wojcik@mail.example',
      passwordHash: 'sha256:5d2f0c',
    },
    {
      id: 'jurgen-weissenborn',
      name: 'Jürgen Weißenborn',
      email: 'jurgen.weissenborn@mail.example',
      passwordHash: 'sha256:a91b7e',
    },
  ];

  /** The first page of a list of records. */
  pageOf<T>(records: readonly T[]): StockPage<T> {
    return { items: [...records], pagination: { limit: 20, offset: 0, total: records.length } };
  }
}
