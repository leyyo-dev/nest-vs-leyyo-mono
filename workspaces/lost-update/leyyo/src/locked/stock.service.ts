import { Inject, Injectable } from '@leyyo/core';
import { Transactional } from '@leyyo/sql';
import type { BikeRow } from '../bikes/bike.dto.ts';
import { BikeRepo } from '../bikes/bike.repo.ts';

/** The stock under a row lock: the read and the write of a sale are one transaction. */
@Injectable()
export class StockService {
  @Inject(BikeRepo)
  private accessor _bikes!: BikeRepo;

  /** Sells one bike: `SELECT ... FOR UPDATE`, then the write, as the handler of the plain row. */
  @Transactional()
  async sell(id: number): Promise<BikeRow | undefined> {
    const bike = await this._bikes.find(id, true);
    return bike && this._bikes.patch(id, { stock: bike.stock - 1 });
  }
}
